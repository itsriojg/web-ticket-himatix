import type { Knex } from 'knex';
import { db } from '../../database/knex';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/errors';
import { generateTicketCode, uuid } from '../../utils/ids';
import { normalizeNim } from '../pesanan/pesanan.service';
import type { GantiPemainInput } from './futsal.schema';

type Queryable = Knex | Knex.Transaction;

interface TeamRow {
  id: string;
  pesanan_id: string;
  nama_tim: string;
  created_at: Date;
  updated_at: Date;
}

interface MemberRow {
  id: string;
  tim_id: string;
  nama: string;
  nim: string;
  prodi: string;
  peran: string;
  aktif: number | boolean;
  urutan: number;
}

interface TicketRow {
  id: string;
  pesanan_id: string;
  anggota_tim_id: string | null;
  jenis_tiket_id: string;
  status: string;
  sesi: string;
  scanned_at: Date | null;
}

export interface FutsalTeamDto {
  id: string;
  namaTim: string;
  pesananId: string;
  kodePesanan: string;
  statusPesanan: string;
  namaPembeli: string;
  nimPembeli: string;
  createdAt: string;
  anggota: Array<{
    id: string;
    nama: string;
    nim: string;
    prodi: string;
    peran: string;
    aktif: boolean;
    tiket: {
      id: string;
      status: string;
      sesi: string;
      scannedAt: string | null;
    } | null;
  }>;
}

async function buildTeamDto(q: Queryable, team: TeamRow): Promise<FutsalTeamDto> {
  const order = await q('pesanan')
    .where({ id: team.pesanan_id })
    .first<{
      kode_pesanan: string;
      status: string;
      nama: string;
      nim: string;
      created_at: Date;
    }>();
  if (!order) {
    throw new NotFoundError('Pesanan tim futsal tidak ditemukan.');
  }
  const members = await q<MemberRow>('anggota_tim')
    .where({ tim_id: team.id })
    .orderBy('urutan', 'asc')
    .orderBy('created_at', 'asc');
  const tickets = await q<TicketRow>('tiket')
    .where({ pesanan_id: team.pesanan_id })
    .whereNotNull('anggota_tim_id');
  const ticketByMember = new Map<string, TicketRow>();
  for (const ticket of tickets) {
    if (ticket.anggota_tim_id) {
      ticketByMember.set(ticket.anggota_tim_id, ticket);
    }
  }

  return {
    id: team.id,
    namaTim: team.nama_tim,
    pesananId: team.pesanan_id,
    kodePesanan: order.kode_pesanan,
    statusPesanan: order.status,
    namaPembeli: order.nama,
    nimPembeli: order.nim,
    createdAt: order.created_at.toISOString(),
    anggota: members.map((member) => {
      const ticket = ticketByMember.get(member.id);
      return {
        id: member.id,
        nama: member.nama,
        nim: member.nim,
        prodi: member.prodi,
        peran: member.peran,
        aktif: Boolean(member.aktif),
        tiket: ticket
          ? {
              id: ticket.id,
              status: ticket.status,
              sesi: ticket.sesi,
              scannedAt: ticket.scanned_at ? ticket.scanned_at.toISOString() : null,
            }
          : null,
      };
    }),
  };
}

export async function listFutsalTeams(): Promise<FutsalTeamDto[]> {
  const teams = await db<TeamRow>('tim_futsal as tf')
    .join('pesanan as p', 'p.id', 'tf.pesanan_id')
    .whereIn('p.status', ['pending', 'perlu_dicek', 'paid'])
    .orderBy('tf.created_at', 'desc')
    .select('tf.*');
  const result: FutsalTeamDto[] = [];
  for (const team of teams) {
    result.push(await buildTeamDto(db, team));
  }
  return result;
}

export async function replaceFutsalMember(
  timId: string,
  anggotaId: string,
  input: GantiPemainInput,
): Promise<FutsalTeamDto> {
  return db.transaction(async (trx) => {
    const now = new Date();
    const team = await trx<TeamRow>('tim_futsal').where({ id: timId }).first();
    if (!team) {
      throw new NotFoundError('Tim futsal tidak ditemukan.');
    }
    const order = await trx<{
      id: string;
      status: string;
    }>('pesanan')
      .where({ id: team.pesanan_id })
      .forUpdate()
      .first();
    if (!order) {
      throw new NotFoundError('Pesanan tim futsal tidak ditemukan.');
    }
    if (!['pending', 'perlu_dicek', 'paid'].includes(order.status)) {
      throw new ConflictError('Pemain tidak dapat diganti karena pesanan sudah tidak aktif.');
    }

    const oldMember = await trx<MemberRow>('anggota_tim')
      .where({ id: anggotaId, tim_id: timId })
      .forUpdate()
      .first();
    if (!oldMember) {
      throw new NotFoundError('Anggota tim tidak ditemukan.');
    }
    if (!oldMember.aktif) {
      throw new ConflictError('Anggota ini sudah dinonaktifkan sebelumnya.');
    }

    const normalizedNim = normalizeNim(input.nim);
    const duplicate = await trx('anggota_tim')
      .where({ tim_id: timId, aktif: true })
      .whereNot({ id: oldMember.id })
      .where({ nim: normalizedNim })
      .first('id');
    if (duplicate) {
      throw new ValidationError('NIM tersebut sudah dipakai anggota aktif lain di tim ini.', [
        { field: 'nim', message: 'NIM sudah dipakai anggota aktif lain.' },
      ]);
    }

    let oldTicket: TicketRow | undefined;
    if (order.status === 'paid') {
      oldTicket = await trx<TicketRow>('tiket')
        .where({ anggota_tim_id: oldMember.id })
        .forUpdate()
        .first();
      if (oldTicket?.status === 'used') {
        throw new ConflictError('Pemain ini sudah melakukan check-in, QR tidak dapat diganti.');
      }
    }

    await trx('anggota_tim').where({ id: oldMember.id }).update({
      aktif: false,
      updated_at: now,
    });

    const newMemberId = uuid();
    await trx('anggota_tim').insert({
      id: newMemberId,
      tim_id: timId,
      nama: input.nama.trim(),
      nim: normalizedNim,
      prodi: input.prodi.trim(),
      peran: oldMember.peran,
      aktif: true,
      urutan: oldMember.urutan,
      created_at: now,
      updated_at: now,
    });

    if (order.status === 'paid') {
      if (oldTicket && oldTicket.status === 'active') {
        await trx('tiket').where({ id: oldTicket.id }).update({
          status: 'void',
          updated_at: now,
        });
      }
      let futsalJenisId = oldTicket?.jenis_tiket_id;
      if (!futsalJenisId) {
        const jenis = await trx<{ id: string; kode: string }>('jenis_tiket').where({ kode: 'futsal' }).first();
        if (!jenis) {
          throw new NotFoundError('Jenis tiket futsal tidak ditemukan.');
        }
        futsalJenisId = jenis.id;
      }
      await trx('tiket').insert({
        id: uuid(),
        pesanan_id: order.id,
        jenis_tiket_id: futsalJenisId,
        anggota_tim_id: newMemberId,
        sesi: 'futsal',
        kode_qr: generateTicketCode(),
        status: 'active',
        scanned_at: null,
        scanned_by: null,
        created_at: now,
        updated_at: now,
      });
    }

    return buildTeamDto(trx, team);
  });
}
