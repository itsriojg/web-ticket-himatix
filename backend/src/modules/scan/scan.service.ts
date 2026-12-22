import { db } from '../../database/knex';
import { ConflictError, NotFoundError } from '../../utils/errors';
import type { AdminContext } from '../../types/auth';
import type { ScanInput } from './scan.schema';

export const SESI_LABELS: Record<string, string> = {
  seminar: 'Seminar Nasional',
  malam_puncak: 'Malam Puncak',
  futsal: 'Lomba Futsal',
};

export interface ScanResultDto {
  ticketId: string;
  sesi: string;
  status: 'used';
  scannedAt: string;
  kodePesanan: string;
  nama: string;
  nim: string;
  prodi: string;
  jenisNama: string;
  anggota: { nama: string; nim: string; prodi: string } | null;
}

interface TicketRow {
  id: string;
  pesanan_id: string;
  jenis_tiket_id: string;
  anggota_tim_id: string | null;
  sesi: string;
  kode_qr: string;
  status: string;
  scanned_at: Date | null;
}

export async function scanQr(input: ScanInput, admin: AdminContext): Promise<ScanResultDto> {
  return db.transaction(async (trx) => {
    const now = new Date();
    const ticket = await trx<TicketRow>('tiket')
      .where({ kode_qr: input.kodeQr })
      .forUpdate()
      .first();
    if (!ticket) {
      throw new NotFoundError('QR tidak dikenali. Pastikan QR berasal dari tiket resmi Exporia.');
    }
    if (ticket.status === 'void') {
      throw new ConflictError('QR ini sudah tidak berlaku.');
    }
    if (ticket.status === 'used') {
      throw new ConflictError('QR sudah pernah dipindai dan tidak dapat digunakan lagi.');
    }
    if (ticket.status !== 'active') {
      throw new ConflictError('QR tidak aktif.');
    }
    if (ticket.sesi !== input.sesi) {
      throw new ConflictError(
        `QR ini berlaku untuk sesi ${SESI_LABELS[ticket.sesi] ?? ticket.sesi}, bukan ${SESI_LABELS[input.sesi] ?? input.sesi}.`,
      );
    }

    const order = await trx('pesanan')
      .where({ id: ticket.pesanan_id })
      .first<{ kode_pesanan: string; nama: string; nim: string; prodi: string; status: string }>();
    if (!order || order.status !== 'paid') {
      throw new ConflictError('Pesanan untuk tiket ini tidak aktif.');
    }

    const affected = await trx('tiket')
      .where({ id: ticket.id, status: 'active' })
      .update({
        status: 'used',
        scanned_at: now,
        scanned_by: admin.id,
        updated_at: now,
      });
    if (affected !== 1) {
      throw new ConflictError('QR sudah dipakai. Silakan pindai ulang.');
    }

    const [jenis, member] = await Promise.all([
      trx<{ id: string; nama: string }>('jenis_tiket')
        .where({ id: ticket.jenis_tiket_id })
        .first(),
      ticket.anggota_tim_id
        ? trx<{ id: string; nama: string; nim: string; prodi: string }>('anggota_tim')
            .where({ id: ticket.anggota_tim_id })
            .first()
        : Promise.resolve(undefined),
    ]);

    return {
      ticketId: ticket.id,
      sesi: ticket.sesi,
      status: 'used',
      scannedAt: now.toISOString(),
      kodePesanan: order.kode_pesanan,
      nama: order.nama,
      nim: order.nim,
      prodi: order.prodi,
      jenisNama: jenis?.nama ?? 'Tiket',
      anggota: member
        ? { nama: member.nama, nim: member.nim, prodi: member.prodi }
        : null,
    };
  });
}

export interface ScanSummaryDto {
  sesi: string | null;
  total: number;
  aktif: number;
  hadir: number;
  batal: number;
  perSesi: Array<{
    sesi: string;
    total: number;
    aktif: number;
    hadir: number;
    batal: number;
  }>;
}

export async function getScanSummary(sesi?: string): Promise<ScanSummaryDto> {
  const rows = await db('tiket').select('sesi', 'status').count('id as total').groupBy('sesi', 'status');
  const map = new Map<string, { sesi: string; total: number; aktif: number; hadir: number; batal: number }>();
  for (const sesiKey of ['seminar', 'malam_puncak', 'futsal']) {
    map.set(sesiKey, { sesi: sesiKey, total: 0, aktif: 0, hadir: 0, batal: 0 });
  }
  for (const row of rows) {
    const sesiKey = row.sesi as string;
    const entry = map.get(sesiKey) ?? { sesi: sesiKey, total: 0, aktif: 0, hadir: 0, batal: 0 };
    const count = Number(row.total);
    if (row.status === 'active') {
      entry.aktif += count;
      entry.total += count;
    } else if (row.status === 'used') {
      entry.hadir += count;
      entry.total += count;
    } else if (row.status === 'void') {
      entry.batal += count;
    }
    map.set(sesiKey, entry);
  }

  const perSesi = [...map.values()];
  const selected = sesi ? perSesi.find((item) => item.sesi === sesi) : undefined;
  const totals = perSesi.reduce(
    (acc, item) => ({
      total: acc.total + item.total,
      aktif: acc.aktif + item.aktif,
      hadir: acc.hadir + item.hadir,
      batal: acc.batal + item.batal,
    }),
    { total: 0, aktif: 0, hadir: 0, batal: 0 },
  );

  return {
    sesi: sesi ?? null,
    ...(selected ?? totals),
    perSesi,
  };
}

export interface RecentScanDto {
  ticketId: string;
  sesi: string;
  kodePesanan: string;
  nama: string;
  nim: string;
  prodi: string;
  jenisNama: string;
  anggotaNama: string | null;
  scannedAt: string;
  scannedByNama: string | null;
}

export async function getRecentScans(limit = 10): Promise<RecentScanDto[]> {
  const rows = await db('tiket as t')
    .join('pesanan as p', 'p.id', 't.pesanan_id')
    .join('jenis_tiket as j', 'j.id', 't.jenis_tiket_id')
    .leftJoin('admin as a', 'a.id', 't.scanned_by')
    .leftJoin('anggota_tim as m', 'm.id', 't.anggota_tim_id')
    .where('t.status', 'used')
    .whereNotNull('t.scanned_at')
    .orderBy('t.scanned_at', 'desc')
    .limit(limit)
    .select(
      't.id',
      't.sesi',
      't.scanned_at',
      'p.kode_pesanan',
      'p.nama',
      'p.nim',
      'p.prodi',
      'j.nama as jenis_nama',
      'a.nama as scanned_by_nama',
      'm.nama as anggota_nama',
    );
  return rows.map((row) => ({
    ticketId: row.id as string,
    sesi: row.sesi as string,
    kodePesanan: row.kode_pesanan as string,
    nama: row.nama as string,
    nim: row.nim as string,
    prodi: row.prodi as string,
    jenisNama: row.jenis_nama as string,
    anggotaNama: (row.anggota_nama as string | null) ?? null,
    scannedAt: (row.scanned_at as Date).toISOString(),
    scannedByNama: (row.scanned_by_nama as string | null) ?? null,
  }));
}
