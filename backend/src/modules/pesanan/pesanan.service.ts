import path from 'node:path';
import type { Knex } from 'knex';
import { db } from '../../database/knex';
import { logger } from '../../config/logger';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../utils/errors';
import {
  constantTimeEqual,
  generateOpaqueToken,
  generateOrderCode,
  generateTicketCode,
  uuid,
} from '../../utils/ids';
import {
  BUKTI_DIR,
  detectImage,
  mimeFromFilename,
  removeFileSafe,
  resolveStoredFile,
  saveImage,
} from '../../utils/storage';
import { verifyCaptcha } from '../captcha/captcha.service';
import type { AcaraRow, JenisTiketRow } from '../acara/acara.service';
import type { AdminContext } from '../../types/auth';
import type {
  AdminListPesananQuery,
  AdminUpdateStatusInput,
  CreatePesananInput,
  LookupPesananInput,
} from './pesanan.schema';

type Queryable = Knex | Knex.Transaction;

export const ACTIVE_SLOT_STATUSES = ['pending', 'perlu_dicek', 'paid'] as const;

interface PesananRow {
  id: string;
  acara_id: string;
  kode_pesanan: string;
  link_token: string;
  nama: string;
  nim: string;
  prodi: string;
  asal_kampus: string | null;
  nominal: number;
  kode_unik: number;
  total_nominal: number;
  bukti_bayar: string | null;
  bukti_uploaded_at: Date | null;
  status: string;
  expired_at: Date;
  verified_by: string | null;
  verified_at: Date | null;
  catatan_admin: string | null;
  created_at: Date;
  updated_at: Date;
}

interface RincianRow {
  id: string;
  pesanan_id: string;
  jenis_tiket_id: string;
  qty: number;
  harga_satuan: number;
  subtotal: number;
  jenis_kode: string;
  jenis_nama: string;
  jenis_deskripsi: string | null;
  jenis_urutan: number;
}

interface TimFutsalRow {
  id: string;
  pesanan_id: string;
  nama_tim: string;
  created_at: Date;
  updated_at: Date;
}

interface AnggotaTimRow {
  id: string;
  tim_id: string;
  nama: string;
  nim: string;
  prodi: string;
  peran: string;
  aktif: number | boolean;
  urutan: number;
  created_at: Date;
  updated_at: Date;
}

interface TiketRow {
  id: string;
  pesanan_id: string;
  jenis_tiket_id: string;
  anggota_tim_id: string | null;
  sesi: string;
  kode_qr: string;
  status: string;
  scanned_at: Date | null;
  scanned_by: string | null;
  created_at: Date;
  updated_at: Date;
  jenis_nama?: string;
  anggota_nama?: string | null;
  anggota_nim?: string | null;
  anggota_prodi?: string | null;
}

export interface PublicTicketDto {
  id: string;
  sesi: string;
  jenisNama: string;
  status: string;
  kodeQr: string | null;
  scannedAt: string | null;
  anggota: { nama: string; nim: string; prodi: string } | null;
}

export interface PublicOrderItemDto {
  jenisTiketId: string;
  kode: string;
  nama: string;
  qty: number;
  hargaSatuan: number;
  subtotal: number;
}

export interface PublicOrderDto {
  kodePesanan: string;
  status: string;
  nama: string;
  nim: string;
  prodi: string;
  asalKampus: string | null;
  nominal: number;
  kodeUnik: number;
  totalNominal: number;
  expiredAt: string;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  buktiUploadedAt: string | null;
  hasBukti: boolean;
  catatanAdmin: string | null;
  items: PublicOrderItemDto[];
  futsal: {
    id: string;
    namaTim: string;
    anggota: Array<{
      id: string;
      nama: string;
      nim: string;
      prodi: string;
      peran: string;
      aktif: boolean;
    }>;
  } | null;
  tickets: PublicTicketDto[];
}

export interface AdminOrderListItemDto {
  id: string;
  kodePesanan: string;
  nama: string;
  nim: string;
  prodi: string;
  status: string;
  nominal: number;
  kodeUnik: number;
  totalNominal: number;
  hasBukti: boolean;
  buktiUploadedAt: string | null;
  expiredAt: string;
  createdAt: string;
  paidAt: string | null;
  catatanAdmin: string | null;
  namaTim: string | null;
  items: Array<{ nama: string; qty: number }>;
}

export interface AdminOrderDetailDto extends Omit<PublicOrderDto, 'futsal' | 'tickets'> {
  id: string;
  futsal: {
    id: string;
    namaTim: string;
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
  } | null;
  tickets: PublicTicketDto[];
  riwayat: Array<{
    id: string;
    dariStatus: string | null;
    keStatus: string;
    catatan: string | null;
    adminNama: string | null;
    createdAt: string;
  }>;
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function normalizeNim(value: string): string {
  return value.trim().toUpperCase();
}

function normalizeKode(value: string): string {
  return value.trim().toUpperCase();
}

export async function expirePendingOrdersInTrx(trx: Knex.Transaction, now = new Date()): Promise<number> {
  const rows = await trx<PesananRow>('pesanan')
    .where({ status: 'pending' })
    .whereNull('bukti_bayar')
    .where('expired_at', '<=', now)
    .select('id')
    .forUpdate();

  if (rows.length === 0) {
    return 0;
  }

  const ids = rows.map((row) => row.id);
  await trx('pesanan')
    .whereIn('id', ids)
    .where({ status: 'pending' })
    .whereNull('bukti_bayar')
    .update({ status: 'expired', updated_at: now });

  await trx('pesanan_status_log').insert(
    ids.map((id) => ({
      id: uuid(),
      pesanan_id: id,
      admin_id: null,
      dari_status: 'pending',
      ke_status: 'expired',
      catatan: 'Kedaluwarsa otomatis karena belum ada bukti bayar.',
      created_at: now,
    })),
  );

  return rows.length;
}

export async function expirePendingOrders(now = new Date()): Promise<number> {
  return db.transaction(async (trx) => {
    // Kunci yang sama dengan pembuatan pesanan agar urutan lock konsisten.
    await trx('acara').orderBy('created_at', 'asc').first().forUpdate();
    return expirePendingOrdersInTrx(trx, now);
  });
}

async function lockAcara(trx: Knex.Transaction): Promise<AcaraRow> {
  const row = await trx<AcaraRow>('acara').orderBy('created_at', 'asc').first().forUpdate();
  if (!row) {
    throw new NotFoundError('Data acara belum diatur.');
  }
  return row;
}

async function countActiveFutsalTeams(trx: Queryable, jenisTiketId: string): Promise<number> {
  const row = await trx('pesanan as p')
    .join('rincian_pesanan as r', 'r.pesanan_id', 'p.id')
    .where('r.jenis_tiket_id', jenisTiketId)
    .whereIn('p.status', [...ACTIVE_SLOT_STATUSES])
    .countDistinct('p.id as total')
    .first<{ total: string | number }>();
  return Number(row?.total ?? 0);
}

interface CalculatedItem {
  jenis: JenisTiketRow;
  qty: number;
  hargaSatuan: number;
  subtotal: number;
}

async function calculateItems(
  trx: Knex.Transaction,
  items: CreatePesananInput['items'],
): Promise<{ items: CalculatedItem[]; nominal: number; futsalJenis: JenisTiketRow | null }> {
  const ids = items.map((item) => item.jenisTiketId);
  const rows = await trx<JenisTiketRow>('jenis_tiket').whereIn('id', ids).forUpdate();
  const map = new Map(rows.map((row) => [row.id, row]));

  const result: CalculatedItem[] = [];
  let futsalJenis: JenisTiketRow | null = null;

  items.forEach((item, index) => {
    const jenis = map.get(item.jenisTiketId);
    if (!jenis) {
      throw new ValidationError('Jenis tiket tidak ditemukan.', [
        { field: `items.${index}.jenisTiketId`, message: 'Jenis tiket tidak ditemukan.' },
      ]);
    }
    if (!jenis.aktif) {
      throw new ValidationError(`${jenis.nama} sedang tidak tersedia.`, [
        { field: `items.${index}.jenisTiketId`, message: `${jenis.nama} sedang tidak tersedia.` },
      ]);
    }
    if (jenis.kode === 'futsal') {
      if (items.length > 1) {
        throw new ValidationError(
          'Tiket futsal harus dipesan terpisah dan tidak boleh digabung dengan tiket lain.',
          [{ field: 'items', message: 'Futsal harus dipesan sendiri.' }],
        );
      }
      if (item.qty !== 1) {
        throw new ValidationError('Satu pesanan futsal hanya untuk satu tim.', [
          { field: 'items.0.qty', message: 'Jumlah tim futsal harus 1.' },
        ]);
      }
      futsalJenis = jenis;
    }
    const hargaSatuan = Number(jenis.harga);
    result.push({
      jenis,
      qty: item.qty,
      hargaSatuan,
      subtotal: hargaSatuan * item.qty,
    });
  });

  if (futsalJenis && result.length !== 1) {
    throw new ValidationError(
      'Tiket futsal harus dipesan terpisah dan tidak boleh digabung dengan tiket lain.',
      [{ field: 'items', message: 'Futsal harus dipesan sendiri.' }],
    );
  }

  const nominal = result.reduce((total, item) => total + item.subtotal, 0);
  return { items: result, nominal, futsalJenis };
}

async function generateUniqueOrderCode(trx: Queryable): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const code = generateOrderCode();
    const existing = await trx('pesanan').where({ kode_pesanan: code }).first('id');
    if (!existing) {
      return code;
    }
  }
  throw new ConflictError('Gagal membuat kode pesanan unik. Silakan coba lagi.');
}

async function generateUniqueLinkToken(trx: Queryable): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const token = generateOpaqueToken(32);
    const existing = await trx('pesanan').where({ link_token: token }).first('id');
    if (!existing) {
      return token;
    }
  }
  throw new ConflictError('Gagal membuat link unik. Silakan coba lagi.');
}

async function pickUniqueKodeUnik(
  trx: Queryable,
  nominal: number,
): Promise<number> {
  const usedRows = await trx('pesanan')
    .whereIn('status', [...ACTIVE_SLOT_STATUSES])
    .select('total_nominal');
  const used = new Set(usedRows.map((row: { total_nominal: number }) => Number(row.total_nominal)));

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const candidate = 100 + Math.floor(Math.random() * 900);
    if (!used.has(nominal + candidate)) {
      return candidate;
    }
  }
  for (let candidate = 100; candidate <= 999; candidate += 1) {
    if (!used.has(nominal + candidate)) {
      return candidate;
    }
  }
  throw new ConflictError('Terlalu banyak pesanan aktif dengan nominal yang sama. Coba lagi nanti.');
}

async function fetchOrderItems(q: Queryable, pesananId: string): Promise<RincianRow[]> {
  return q<RincianRow>('rincian_pesanan as r')
    .join('jenis_tiket as j', 'j.id', 'r.jenis_tiket_id')
    .where('r.pesanan_id', pesananId)
    .orderBy('j.urutan', 'asc')
    .select(
      'r.id',
      'r.pesanan_id',
      'r.jenis_tiket_id',
      'r.qty',
      'r.harga_satuan',
      'r.subtotal',
      'j.kode as jenis_kode',
      'j.nama as jenis_nama',
      'j.deskripsi as jenis_deskripsi',
      'j.urutan as jenis_urutan',
    );
}

async function fetchTickets(
  q: Queryable,
  pesananId: string,
  includeVoid: boolean,
): Promise<TiketRow[]> {
  const query = q<TiketRow>('tiket as t')
    .leftJoin('jenis_tiket as j', 'j.id', 't.jenis_tiket_id')
    .leftJoin('anggota_tim as a', 'a.id', 't.anggota_tim_id')
    .where('t.pesanan_id', pesananId)
    .orderByRaw("FIELD(t.sesi, 'seminar', 'malam_puncak', 'futsal')")
    .orderBy('a.urutan', 'asc')
    .orderBy('t.created_at', 'asc')
    .select(
      't.*',
      'j.nama as jenis_nama',
      'a.nama as anggota_nama',
      'a.nim as anggota_nim',
      'a.prodi as anggota_prodi',
    );
  if (!includeVoid) {
    query.whereIn('t.status', ['active', 'used']);
  }
  return query;
}

function ticketDto(row: TiketRow): PublicTicketDto {
  return {
    id: row.id,
    sesi: row.sesi,
    jenisNama: row.jenis_nama ?? 'Tiket',
    status: row.status,
    kodeQr: row.status === 'void' ? null : row.kode_qr,
    scannedAt: iso(row.scanned_at),
    anggota: row.anggota_nama
      ? {
          nama: row.anggota_nama,
          nim: row.anggota_nim ?? '',
          prodi: row.anggota_prodi ?? '',
        }
      : null,
  };
}

async function buildPublicOrderDetail(
  q: Queryable,
  row: PesananRow,
): Promise<PublicOrderDto> {
  const [items, team] = await Promise.all([
    fetchOrderItems(q, row.id),
    q<TimFutsalRow>('tim_futsal').where({ pesanan_id: row.id }).first(),
  ]);

  let futsal: PublicOrderDto['futsal'] = null;
  if (team) {
    const anggota = await q<AnggotaTimRow>('anggota_tim')
      .where({ tim_id: team.id, aktif: true })
      .orderBy('urutan', 'asc')
      .orderBy('created_at', 'asc');
    futsal = {
      id: team.id,
      namaTim: team.nama_tim,
      anggota: anggota.map((member) => ({
        id: member.id,
        nama: member.nama,
        nim: member.nim,
        prodi: member.prodi,
        peran: member.peran,
        aktif: Boolean(member.aktif),
      })),
    };
  }

  const tickets = row.status === 'paid' ? await fetchTickets(q, row.id, false) : [];

  return {
    kodePesanan: row.kode_pesanan,
    status: row.status,
    nama: row.nama,
    nim: row.nim,
    prodi: row.prodi,
    asalKampus: row.asal_kampus,
    nominal: Number(row.nominal),
    kodeUnik: Number(row.kode_unik),
    totalNominal: Number(row.total_nominal),
    expiredAt: row.expired_at.toISOString(),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    paidAt: iso(row.verified_at),
    buktiUploadedAt: iso(row.bukti_uploaded_at),
    hasBukti: Boolean(row.bukti_bayar),
    catatanAdmin: row.catatan_admin,
    items: items.map((item) => ({
      jenisTiketId: item.jenis_tiket_id,
      kode: item.jenis_kode,
      nama: item.jenis_nama,
      qty: Number(item.qty),
      hargaSatuan: Number(item.harga_satuan),
      subtotal: Number(item.subtotal),
    })),
    futsal,
    tickets: tickets.map(ticketDto),
  };
}

export async function createOrder(
  input: CreatePesananInput,
): Promise<PublicOrderDto & { linkToken: string; link: string }> {
  await verifyCaptcha(input.captchaId, input.captchaAnswer);

  return db.transaction(async (trx) => {
    const acara = await lockAcara(trx);
    const now = new Date();

    if (!acara.aktif) {
      throw new ValidationError('Penjualan tiket sedang ditutup.');
    }
    if (acara.penjualan_buka_at && now.getTime() < acara.penjualan_buka_at.getTime()) {
      throw new ValidationError('Penjualan tiket belum dibuka.');
    }
    if (acara.penjualan_tutup_at && now.getTime() > acara.penjualan_tutup_at.getTime()) {
      throw new ValidationError('Penjualan tiket sudah ditutup.');
    }

    await expirePendingOrdersInTrx(trx, now);

    const nim = normalizeNim(input.nim);
    const pendingRow = await trx('pesanan')
      .where({ nim, status: 'pending' })
      .count('id as total')
      .first<{ total: string | number }>();
    if (Number(pendingRow?.total ?? 0) >= 3) {
      throw new ConflictError(
        'Batas maksimal 3 pesanan pending untuk NIM ini sudah tercapai. Selesaikan atau tunggu pesanan sebelumnya selesai.',
      );
    }

    const calculated = await calculateItems(trx, input.items);
    let futsalData: CreatePesananInput['futsal'];

    if (calculated.futsalJenis) {
      if (!input.futsal) {
        throw new ValidationError('Data tim futsal wajib diisi untuk pesanan futsal.', [
          { field: 'futsal', message: 'Isi nama tim dan 5 anggota.' },
        ]);
      }
      futsalData = input.futsal;
      const quota = calculated.futsalJenis.kuota ?? 8;
      const activeTeams = await countActiveFutsalTeams(trx, calculated.futsalJenis.id);
      if (activeTeams >= quota) {
        throw new ConflictError(
          `Kuota pendaftaran futsal sudah penuh (maksimal ${quota} tim).`,
        );
      }
    } else if (input.futsal) {
      throw new ValidationError('Data tim futsal hanya boleh diisi untuk pesanan tiket futsal.', [
        { field: 'futsal', message: 'Data futsal tidak relevan untuk tiket non-futsal.' },
      ]);
    }

    const nominal = calculated.nominal;
    const kodeUnik = await pickUniqueKodeUnik(trx, nominal);
    const totalNominal = nominal + kodeUnik;
    const orderId = uuid();
    const kodePesanan = await generateUniqueOrderCode(trx);
    const linkToken = await generateUniqueLinkToken(trx);
    const expiryHours = acara.expiry_hours ?? 24;
    const expiredAt = new Date(now.getTime() + expiryHours * 60 * 60 * 1000);

    await trx('pesanan').insert({
      id: orderId,
      acara_id: acara.id,
      kode_pesanan: kodePesanan,
      link_token: linkToken,
      nama: input.nama.trim(),
      nim,
      prodi: input.prodi.trim(),
      asal_kampus: input.asalKampus?.trim() || null,
      nominal,
      kode_unik: kodeUnik,
      total_nominal: totalNominal,
      bukti_bayar: null,
      bukti_uploaded_at: null,
      status: 'pending',
      expired_at: expiredAt,
      verified_by: null,
      verified_at: null,
      catatan_admin: null,
      created_at: now,
      updated_at: now,
    });

    await trx('rincian_pesanan').insert(
      calculated.items.map((item) => ({
        id: uuid(),
        pesanan_id: orderId,
        jenis_tiket_id: item.jenis.id,
        qty: item.qty,
        harga_satuan: item.hargaSatuan,
        subtotal: item.subtotal,
      })),
    );

    if (futsalData) {
      const timId = uuid();
      await trx('tim_futsal').insert({
        id: timId,
        pesanan_id: orderId,
        nama_tim: futsalData.namaTim.trim(),
        created_at: now,
        updated_at: now,
      });
      await trx('anggota_tim').insert(
        futsalData.anggota.map((member, index) => ({
          id: uuid(),
          tim_id: timId,
          nama: member.nama.trim(),
          nim: normalizeNim(member.nim),
          prodi: member.prodi.trim(),
          peran: index === 0 ? 'kapten' : 'pemain',
          aktif: true,
          urutan: index + 1,
          created_at: now,
          updated_at: now,
        })),
      );
    }

    await trx('pesanan_status_log').insert({
      id: uuid(),
      pesanan_id: orderId,
      admin_id: null,
      dari_status: null,
      ke_status: 'pending',
      catatan: 'Pesanan dibuat oleh pembeli.',
      created_at: now,
    });

    const orderRow = await trx<PesananRow>('pesanan').where({ id: orderId }).first();
    if (!orderRow) {
      throw new NotFoundError('Pesanan gagal dibuat.');
    }
    const detail = await buildPublicOrderDetail(trx, orderRow);
    return {
      ...detail,
      linkToken,
      link: `/tiket-saya?token=${linkToken}`,
    };
  });
}

async function findOrderByKode(kode: string): Promise<PesananRow | undefined> {
  return db<PesananRow>('pesanan').where({ kode_pesanan: normalizeKode(kode) }).first();
}

export async function getOrderByKodeWithToken(
  kode: string,
  token: string | undefined,
): Promise<PublicOrderDto> {
  await expirePendingOrders();
  const row = await findOrderByKode(kode);
  if (!row || !token || !constantTimeEqual(row.link_token, token)) {
    throw new NotFoundError('Pesanan tidak ditemukan. Pastikan kamu membuka link yang benar.');
  }
  return buildPublicOrderDetail(db, row);
}

export async function getOrderByLinkToken(linkToken: string): Promise<PublicOrderDto> {
  await expirePendingOrders();
  const row = await db<PesananRow>('pesanan').where({ link_token: linkToken }).first();
  if (!row) {
    throw new NotFoundError('Link Tiket Saya tidak valid atau sudah tidak tersedia.');
  }
  return buildPublicOrderDetail(db, row);
}

export async function lookupOrder(input: LookupPesananInput): Promise<PublicOrderDto> {
  await expirePendingOrders();
  const row = await db<PesananRow>('pesanan')
    .where({
      kode_pesanan: normalizeKode(input.kodePesanan),
      nim: normalizeNim(input.nim),
    })
    .first();
  if (!row) {
    throw new NotFoundError('Pesanan tidak ditemukan. Periksa kembali kode pesanan dan NIM.');
  }
  return buildPublicOrderDetail(db, row);
}

export async function uploadBuktiBayar(
  kode: string,
  token: string | undefined,
  buffer: Buffer,
): Promise<PublicOrderDto> {
  const kind = detectImage(buffer);
  if (!kind) {
    throw new ValidationError('Bukti bayar harus berupa gambar JPG atau PNG yang valid.', [
      { field: 'file', message: 'Format file harus JPG atau PNG.' },
    ]);
  }

  await expirePendingOrders();

  return db.transaction(async (trx) => {
    const row = await trx<PesananRow>('pesanan')
      .where({ kode_pesanan: normalizeKode(kode) })
      .forUpdate()
      .first();

    if (!row || !token || !constantTimeEqual(row.link_token, token)) {
      throw new NotFoundError('Pesanan tidak ditemukan. Pastikan kamu membuka link yang benar.');
    }
    if (row.status === 'paid') {
      throw new ConflictError('Pesanan ini sudah dibayar dan terverifikasi.');
    }
    if (row.status === 'expired') {
      throw new ConflictError('Pesanan sudah kedaluwarsa. Silakan buat pesanan baru.');
    }
    if (row.status === 'cancelled') {
      throw new ConflictError('Pesanan sudah dibatalkan.');
    }
    if (!['pending', 'perlu_dicek'].includes(row.status)) {
      throw new ConflictError('Pesanan tidak dapat menerima bukti bayar saat ini.');
    }

    const now = new Date();
    const filename = saveImage(BUKTI_DIR, buffer, kind);
    const oldFilename = row.bukti_bayar;
    try {
      const affected = await trx('pesanan')
        .where({ id: row.id })
        .whereIn('status', ['pending', 'perlu_dicek'])
        .update({
          bukti_bayar: filename,
          bukti_uploaded_at: now,
          updated_at: now,
        });
      if (!affected) {
        throw new ConflictError('Status pesanan berubah saat upload. Silakan coba lagi.');
      }
    } catch (error) {
      removeFileSafe(resolveStoredFile(BUKTI_DIR, filename) ?? path.join(BUKTI_DIR, filename));
      throw error;
    }

    if (oldFilename && oldFilename !== filename) {
      removeFileSafe(path.join(BUKTI_DIR, oldFilename));
    }

    const updatedRow = await trx<PesananRow>('pesanan').where({ id: row.id }).first();
    if (!updatedRow) {
      throw new NotFoundError('Pesanan tidak ditemukan.');
    }
    return buildPublicOrderDetail(trx, updatedRow);
  });
}

export async function listAdminOrders(
  query: AdminListPesananQuery,
): Promise<{ items: AdminOrderListItemDto[]; meta: { page: number; perPage: number; total: number; totalPages: number } }> {
  await expirePendingOrders();

  const buildBase = () => {
    const q = db('pesanan as p').leftJoin('tim_futsal as tf', 'tf.pesanan_id', 'p.id');
    if (query.semua !== 'true') {
      q.whereNotNull('p.bukti_bayar');
    }
    if (query.status) {
      q.where('p.status', query.status);
    }
    if (query.q) {
      const like = `%${query.q}%`;
      q.where((builder) => {
        builder
          .where('p.nama', 'like', like)
          .orWhere('p.nim', 'like', like)
          .orWhere('p.kode_pesanan', 'like', like)
          .orWhere('tf.nama_tim', 'like', like);
      });
    }
    return q;
  };

  const totalRow = await buildBase().countDistinct({ total: 'p.id' }).first<{ total: string | number }>();
  const total = Number(totalRow?.total ?? 0);
  const page = query.page;
  const perPage = query.perPage;

  const rows = await buildBase()
    .select('p.*', 'tf.nama_tim')
    .orderBy('p.bukti_uploaded_at', 'desc')
    .orderBy('p.created_at', 'desc')
    .limit(perPage)
    .offset((page - 1) * perPage);

  const ids = rows.map((row) => row.id as string);
  const itemsByOrder = new Map<string, Array<{ nama: string; qty: number }>>();
  if (ids.length > 0) {
    const itemRows = await db('rincian_pesanan as r')
      .join('jenis_tiket as j', 'j.id', 'r.jenis_tiket_id')
      .whereIn('r.pesanan_id', ids)
      .orderBy('j.urutan', 'asc')
      .select('r.pesanan_id', 'j.nama', 'r.qty');
    for (const row of itemRows) {
      const list = itemsByOrder.get(row.pesanan_id as string) ?? [];
      list.push({ nama: row.nama as string, qty: Number(row.qty) });
      itemsByOrder.set(row.pesanan_id as string, list);
    }
  }

  const items: AdminOrderListItemDto[] = rows.map((row) => ({
    id: row.id as string,
    kodePesanan: row.kode_pesanan as string,
    nama: row.nama as string,
    nim: row.nim as string,
    prodi: row.prodi as string,
    status: row.status as string,
    nominal: Number(row.nominal),
    kodeUnik: Number(row.kode_unik),
    totalNominal: Number(row.total_nominal),
    hasBukti: Boolean(row.bukti_bayar),
    buktiUploadedAt: iso(row.bukti_uploaded_at as Date | null),
    expiredAt: (row.expired_at as Date).toISOString(),
    createdAt: (row.created_at as Date).toISOString(),
    paidAt: iso(row.verified_at as Date | null),
    catatanAdmin: (row.catatan_admin as string | null) ?? null,
    namaTim: (row.nama_tim as string | null) ?? null,
    items: itemsByOrder.get(row.id as string) ?? [],
  }));

  const totalPages = perPage > 0 ? Math.ceil(total / perPage) : 0;
  return { items, meta: { page, perPage, total, totalPages } };
}

export async function getAdminOrderDetail(id: string): Promise<AdminOrderDetailDto> {
  await expirePendingOrders();
  const row = await db<PesananRow>('pesanan').where({ id }).first();
  if (!row) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }

  const [items, team, tickets, riwayatRaw] = await Promise.all([
    fetchOrderItems(db, row.id),
    db<TimFutsalRow>('tim_futsal').where({ pesanan_id: row.id }).first(),
    fetchTickets(db, row.id, true),
    db('pesanan_status_log as l')
      .leftJoin('admin as a', 'a.id', 'l.admin_id')
      .where('l.pesanan_id', row.id)
      .orderBy('l.created_at', 'asc')
      .select('l.id', 'l.dari_status', 'l.ke_status', 'l.catatan', 'l.created_at', 'a.nama as admin_nama'),
  ]);

  const ticketByMember = new Map<string, TiketRow>();
  for (const ticket of tickets) {
    if (ticket.anggota_tim_id) {
      ticketByMember.set(ticket.anggota_tim_id, ticket);
    }
  }

  let futsal: AdminOrderDetailDto['futsal'] = null;
  if (team) {
    const anggota = await db<AnggotaTimRow>('anggota_tim')
      .where({ tim_id: team.id })
      .orderBy('urutan', 'asc')
      .orderBy('created_at', 'asc');
    futsal = {
      id: team.id,
      namaTim: team.nama_tim,
      anggota: anggota.map((member) => {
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
                scannedAt: iso(ticket.scanned_at),
              }
            : null,
        };
      }),
    };
  }

  return {
    id: row.id,
    kodePesanan: row.kode_pesanan,
    status: row.status,
    nama: row.nama,
    nim: row.nim,
    prodi: row.prodi,
    asalKampus: row.asal_kampus,
    nominal: Number(row.nominal),
    kodeUnik: Number(row.kode_unik),
    totalNominal: Number(row.total_nominal),
    expiredAt: row.expired_at.toISOString(),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    paidAt: iso(row.verified_at),
    buktiUploadedAt: iso(row.bukti_uploaded_at),
    hasBukti: Boolean(row.bukti_bayar),
    catatanAdmin: row.catatan_admin,
    items: items.map((item) => ({
      jenisTiketId: item.jenis_tiket_id,
      kode: item.jenis_kode,
      nama: item.jenis_nama,
      qty: Number(item.qty),
      hargaSatuan: Number(item.harga_satuan),
      subtotal: Number(item.subtotal),
    })),
    futsal,
    tickets: tickets.map(ticketDto),
    riwayat: riwayatRaw.map((log) => ({
      id: log.id as string,
      dariStatus: (log.dari_status as string | null) ?? null,
      keStatus: log.ke_status as string,
      catatan: (log.catatan as string | null) ?? null,
      adminNama: (log.admin_nama as string | null) ?? null,
      createdAt: (log.created_at as Date).toISOString(),
    })),
  };
}

async function issueTicketsForOrder(
  trx: Knex.Transaction,
  order: PesananRow,
  now: Date,
): Promise<void> {
  const existing = await trx('tiket').where({ pesanan_id: order.id }).first('id');
  if (existing) {
    return;
  }

  const items = await fetchOrderItems(trx, order.id);
  const ticketRows: Array<Record<string, unknown>> = [];

  for (const item of items) {
    const qty = Number(item.qty);
    if (item.jenis_kode === 'futsal') {
      const team = await trx<TimFutsalRow>('tim_futsal').where({ pesanan_id: order.id }).first();
      if (!team) {
        throw new ValidationError('Data tim futsal tidak ditemukan untuk pesanan ini.');
      }
      const members = await trx<AnggotaTimRow>('anggota_tim')
        .where({ tim_id: team.id, aktif: true })
        .orderBy('urutan', 'asc')
        .orderBy('created_at', 'asc');
      if (members.length === 0) {
        throw new ValidationError('Tim futsal tidak memiliki anggota aktif.');
      }
      for (const member of members) {
        ticketRows.push({
          id: uuid(),
          pesanan_id: order.id,
          jenis_tiket_id: item.jenis_tiket_id,
          anggota_tim_id: member.id,
          sesi: 'futsal',
          kode_qr: generateTicketCode(),
          status: 'active',
          scanned_at: null,
          scanned_by: null,
          created_at: now,
          updated_at: now,
        });
      }
      continue;
    }

    if (item.jenis_kode === 'terusan') {
      const paket = await trx<{ sesi: string; jenis_tiket_id: string }>('paket_isi')
        .where({ jenis_tiket_id: item.jenis_tiket_id })
        .orderBy('urutan', 'asc');
      const sessions = paket.length > 0 ? paket.map((p) => p.sesi) : ['seminar', 'malam_puncak'];
      for (let unit = 0; unit < qty; unit += 1) {
        for (const sesi of sessions) {
          ticketRows.push({
            id: uuid(),
            pesanan_id: order.id,
            jenis_tiket_id: item.jenis_tiket_id,
            anggota_tim_id: null,
            sesi,
            kode_qr: generateTicketCode(),
            status: 'active',
            scanned_at: null,
            scanned_by: null,
            created_at: now,
            updated_at: now,
          });
        }
      }
      continue;
    }

    const sesi =
      item.jenis_kode === 'malam_puncak'
        ? 'malam_puncak'
        : item.jenis_kode === 'seminar'
          ? 'seminar'
          : item.jenis_kode;
    for (let unit = 0; unit < qty; unit += 1) {
      ticketRows.push({
        id: uuid(),
        pesanan_id: order.id,
        jenis_tiket_id: item.jenis_tiket_id,
        anggota_tim_id: null,
        sesi,
        kode_qr: generateTicketCode(),
        status: 'active',
        scanned_at: null,
        scanned_by: null,
        created_at: now,
        updated_at: now,
      });
    }
  }

  if (ticketRows.length > 0) {
    await trx('tiket').insert(ticketRows);
  }
}

export async function updateOrderStatus(
  id: string,
  input: AdminUpdateStatusInput,
  admin: AdminContext,
): Promise<AdminOrderDetailDto> {
  await expirePendingOrders();

  await db.transaction(async (trx) => {
    const now = new Date();
    const row = await trx<PesananRow>('pesanan').where({ id }).forUpdate().first();
    if (!row) {
      throw new NotFoundError('Pesanan tidak ditemukan.');
    }
    if (row.status === input.status) {
      throw new ValidationError('Status pesanan tidak berubah.');
    }

    const updates: Record<string, unknown> = {
      status: input.status,
      updated_at: now,
    };
    if (input.catatan !== undefined) {
      updates.catatan_admin = input.catatan && input.catatan.trim() ? input.catatan.trim() : null;
    }

    if (input.status === 'paid') {
      if (!['pending', 'perlu_dicek'].includes(row.status)) {
        throw new ConflictError(`Pesanan berstatus ${row.status} tidak dapat ditandai paid.`);
      }
      if (!row.bukti_bayar) {
        throw new ValidationError(
          'Pesanan belum memiliki bukti bayar. Minta pembeli mengunggah bukti terlebih dahulu.',
          [{ field: 'status', message: 'Bukti bayar belum diunggah.' }],
        );
      }
      await issueTicketsForOrder(trx, row, now);
      updates.verified_by = admin.id;
      updates.verified_at = now;
    } else if (input.status === 'perlu_dicek') {
      if (row.status !== 'pending') {
        throw new ConflictError('Status perlu_dicek hanya dapat dipilih dari pesanan pending.');
      }
      if (!row.bukti_bayar) {
        throw new ValidationError(
          'Pesanan belum memiliki bukti bayar. Minta pembeli mengunggah bukti terlebih dahulu.',
          [{ field: 'status', message: 'Bukti bayar belum diunggah.' }],
        );
      }
    } else if (input.status === 'cancelled') {
      if (!['pending', 'perlu_dicek', 'paid', 'expired'].includes(row.status)) {
        throw new ConflictError('Pesanan tidak dapat dibatalkan pada status ini.');
      }
      if (row.status === 'paid') {
        const used = await trx('tiket')
          .where({ pesanan_id: row.id, status: 'used' })
          .first('id');
        if (used) {
          throw new ConflictError('Pesanan tidak dapat dibatalkan karena tiket sudah digunakan.');
        }
        await trx('tiket')
          .where({ pesanan_id: row.id, status: 'active' })
          .update({ status: 'void', updated_at: now });
      }
    }

    await trx('pesanan').where({ id: row.id }).update(updates);
    await trx('pesanan_status_log').insert({
      id: uuid(),
      pesanan_id: row.id,
      admin_id: admin.id,
      dari_status: row.status,
      ke_status: input.status,
      catatan: input.catatan?.trim() || null,
      created_at: now,
    });
  });

  return getAdminOrderDetail(id);
}

export async function getBuktiFile(
  id: string,
): Promise<{ filePath: string; mime: string; filename: string }> {
  const row = await db<PesananRow>('pesanan').where({ id }).first();
  if (!row) {
    throw new NotFoundError('Pesanan tidak ditemukan.');
  }
  if (!row.bukti_bayar) {
    throw new NotFoundError('Pesanan ini belum memiliki bukti bayar.');
  }
  const filePath = resolveStoredFile(BUKTI_DIR, row.bukti_bayar);
  if (!filePath) {
    throw new NotFoundError('File bukti bayar tidak ditemukan di server.');
  }
  return {
    filePath,
    mime: mimeFromFilename(row.bukti_bayar),
    filename: row.bukti_bayar,
  };
}

export async function listOfflinePaidCodes(): Promise<{
  generatedAt: string;
  orders: Array<{
    kodePesanan: string;
    nama: string;
    nim: string;
    prodi: string;
    namaTim: string | null;
    tickets: Array<{
      kodeQr: string;
      sesi: string;
      status: string;
      anggotaNama: string | null;
      anggotaNim: string | null;
    }>;
  }>;
}> {
  await expirePendingOrders();
  const orders = await db('pesanan as p')
    .leftJoin('tim_futsal as tf', 'tf.pesanan_id', 'p.id')
    .where('p.status', 'paid')
    .orderBy('p.created_at', 'asc')
    .select('p.id', 'p.kode_pesanan', 'p.nama', 'p.nim', 'p.prodi', 'tf.nama_tim');

  const ids = orders.map((row) => row.id as string);
  const ticketsByOrder = new Map<
    string,
    Array<{
      kodeQr: string;
      sesi: string;
      status: string;
      anggotaNama: string | null;
      anggotaNim: string | null;
    }>
  >();

  if (ids.length > 0) {
    const tickets = await db('tiket as t')
      .leftJoin('anggota_tim as a', 'a.id', 't.anggota_tim_id')
      .whereIn('t.pesanan_id', ids)
      .whereIn('t.status', ['active', 'used'])
      .orderByRaw("FIELD(t.sesi, 'seminar', 'malam_puncak', 'futsal')")
      .orderBy('a.urutan', 'asc')
      .orderBy('t.created_at', 'asc')
      .select(
        't.pesanan_id',
        't.kode_qr',
        't.sesi',
        't.status',
        'a.nama as anggota_nama',
        'a.nim as anggota_nim',
      );
    for (const ticket of tickets) {
      const list = ticketsByOrder.get(ticket.pesanan_id as string) ?? [];
      list.push({
        kodeQr: ticket.kode_qr as string,
        sesi: ticket.sesi as string,
        status: ticket.status as string,
        anggotaNama: (ticket.anggota_nama as string | null) ?? null,
        anggotaNim: (ticket.anggota_nim as string | null) ?? null,
      });
      ticketsByOrder.set(ticket.pesanan_id as string, list);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    orders: orders.map((row) => ({
      kodePesanan: row.kode_pesanan as string,
      nama: row.nama as string,
      nim: row.nim as string,
      prodi: row.prodi as string,
      namaTim: (row.nama_tim as string | null) ?? null,
      tickets: ticketsByOrder.get(row.id as string) ?? [],
    })),
  };
}

export async function getAdminOverview(): Promise<{
  pesanan: {
    total: number;
    pending: number;
    perluDicek: number;
    paid: number;
    expired: number;
    cancelled: number;
    menungguVerifikasi: number;
  };
  pendapatan: number;
  tiket: { total: number; active: number; used: number; void: number };
  futsal: { terpakai: number; kuota: number };
}> {
  await expirePendingOrders();

  const statusRows = await db('pesanan')
    .select('status')
    .count('id as total')
    .groupBy('status');
  const statusCount = new Map<string, number>();
  for (const row of statusRows) {
    statusCount.set(row.status as string, Number(row.total));
  }

  const menunggu = await db('pesanan')
    .where({ status: 'pending' })
    .whereNotNull('bukti_bayar')
    .count('id as total')
    .first<{ total: string | number }>();

  const revenue = await db('pesanan')
    .where({ status: 'paid' })
    .sum('total_nominal as total')
    .first<{ total: string | number | null }>();

  const ticketRows = await db('tiket').select('status').count('id as total').groupBy('status');
  const ticketCount = new Map<string, number>();
  for (const row of ticketRows) {
    ticketCount.set(row.status as string, Number(row.total));
  }

  const futsal = await db<JenisTiketRow>('jenis_tiket').where({ kode: 'futsal' }).first();
  const activeTeams = futsal ? await countActiveFutsalTeams(db, futsal.id) : 0;

  return {
    pesanan: {
      total: [...statusCount.values()].reduce((sum, value) => sum + value, 0),
      pending: statusCount.get('pending') ?? 0,
      perluDicek: statusCount.get('perlu_dicek') ?? 0,
      paid: statusCount.get('paid') ?? 0,
      expired: statusCount.get('expired') ?? 0,
      cancelled: statusCount.get('cancelled') ?? 0,
      menungguVerifikasi: Number(menunggu?.total ?? 0),
    },
    pendapatan: Number(revenue?.total ?? 0),
    tiket: {
      total: [...ticketCount.values()].reduce((sum, value) => sum + value, 0),
      active: ticketCount.get('active') ?? 0,
      used: ticketCount.get('used') ?? 0,
      void: ticketCount.get('void') ?? 0,
    },
    futsal: {
      terpakai: activeTeams,
      kuota: futsal?.kuota ?? 8,
    },
  };
}

export async function runExpirySafely(): Promise<void> {
  try {
    const count = await expirePendingOrders();
    if (count > 0) {
      logger.info({ count }, 'Pesanan pending kedaluwarsa diproses');
    }
  } catch (error) {
    logger.error({ err: error }, 'Gagal memproses pesanan kedaluwarsa');
  }
}
