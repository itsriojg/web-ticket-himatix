import { db } from '../../database/knex';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/errors';
import {
  QRIS_DIR,
  detectImage,
  removeFileSafe,
  resolveStoredFile,
  saveImage,
} from '../../utils/storage';
import type { UpdateAcaraInput, UpdateJenisTiketInput } from './acara.schema';

export interface AcaraRow {
  id: string;
  nama: string;
  slug: string;
  deskripsi: string;
  tanggal_mulai: Date;
  tanggal_selesai: Date;
  lokasi: string;
  alamat: string | null;
  qris_image_path: string | null;
  qris_nama: string | null;
  whatsapp_admin: string | null;
  expiry_hours: number;
  penjualan_buka_at: Date | null;
  penjualan_tutup_at: Date | null;
  aktif: number | boolean;
  created_at: Date;
  updated_at: Date;
}

export interface JenisTiketRow {
  id: string;
  acara_id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  harga: number;
  kuota: number | null;
  aktif: number | boolean;
  urutan: number;
  created_at: Date;
  updated_at: Date;
}

interface PaketIsiRow {
  id: string;
  jenis_tiket_id: string;
  sesi: string;
  nama_sesi: string;
  urutan: number;
}

export interface PublicJenisTiketDto {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  harga: number;
  aktif: boolean;
  urutan: number;
  paketIsi: Array<{ sesi: string; namaSesi: string }>;
}

export interface AdminJenisTiketDto extends PublicJenisTiketDto {
  kuota: number | null;
  terpakai?: number;
}

export interface PublicAcaraDto {
  id: string;
  nama: string;
  slug: string;
  deskripsi: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  lokasi: string;
  alamat: string | null;
  qrisNama: string | null;
  whatsappAdmin: string | null;
  qrisImageUrl: string | null;
  expiryHours: number;
  penjualanBukaAt: string | null;
  penjualanTutupAt: string | null;
  penjualanStatus: 'aktif' | 'ditutup' | 'belum_dibuka';
  aktif: boolean;
  jenisTiket: PublicJenisTiketDto[];
  diperbaruiPada: string;
}

export async function getAcaraRow(): Promise<AcaraRow> {
  const row = await db<AcaraRow>('acara').orderBy('created_at', 'asc').first();
  if (!row) {
    throw new NotFoundError('Data acara belum diatur.');
  }
  return row;
}

function salesStatus(row: AcaraRow, now = new Date()): 'aktif' | 'ditutup' | 'belum_dibuka' {
  if (!row.aktif) {
    return 'ditutup';
  }
  if (row.penjualan_buka_at && now.getTime() < row.penjualan_buka_at.getTime()) {
    return 'belum_dibuka';
  }
  if (row.penjualan_tutup_at && now.getTime() > row.penjualan_tutup_at.getTime()) {
    return 'ditutup';
  }
  return 'aktif';
}

function toPublicJenisTiket(
  row: JenisTiketRow,
  paket: PaketIsiRow[],
): PublicJenisTiketDto {
  return {
    id: row.id,
    kode: row.kode,
    nama: row.nama,
    deskripsi: row.deskripsi,
    harga: Number(row.harga),
    aktif: Boolean(row.aktif),
    urutan: row.urutan,
    paketIsi: paket
      .filter((item) => item.jenis_tiket_id === row.id)
      .sort((a, b) => a.urutan - b.urutan)
      .map((item) => ({ sesi: item.sesi, namaSesi: item.nama_sesi })),
  };
}

export async function listJenisTiketRows(): Promise<JenisTiketRow[]> {
  return db<JenisTiketRow>('jenis_tiket').orderBy('urutan', 'asc');
}

export async function listPaketIsiRows(): Promise<PaketIsiRow[]> {
  return db<PaketIsiRow>('paket_isi').orderBy('urutan', 'asc');
}

export async function getPublicAcara(): Promise<PublicAcaraDto> {
  const acara = await getAcaraRow();
  const [jenisTiket, paket] = await Promise.all([listJenisTiketRows(), listPaketIsiRows()]);
  const now = new Date();

  return {
    id: acara.id,
    nama: acara.nama,
    slug: acara.slug,
    deskripsi: acara.deskripsi,
    tanggalMulai: acara.tanggal_mulai.toISOString(),
    tanggalSelesai: acara.tanggal_selesai.toISOString(),
    lokasi: acara.lokasi,
    alamat: acara.alamat,
    qrisNama: acara.qris_nama,
    whatsappAdmin: acara.whatsapp_admin,
    qrisImageUrl: acara.qris_image_path ? '/acara/qris-image' : null,
    expiryHours: acara.expiry_hours,
    penjualanBukaAt: acara.penjualan_buka_at ? acara.penjualan_buka_at.toISOString() : null,
    penjualanTutupAt: acara.penjualan_tutup_at ? acara.penjualan_tutup_at.toISOString() : null,
    penjualanStatus: salesStatus(acara, now),
    aktif: Boolean(acara.aktif),
    jenisTiket: jenisTiket.map((item) => toPublicJenisTiket(item, paket)),
    diperbaruiPada: acara.updated_at.toISOString(),
  };
}

export async function getPublicJenisTiket(): Promise<PublicJenisTiketDto[]> {
  const [jenisTiket, paket] = await Promise.all([listJenisTiketRows(), listPaketIsiRows()]);
  return jenisTiket.map((item) => toPublicJenisTiket(item, paket));
}

async function countFutsalActiveTeams(jenisTiketId: string): Promise<number> {
  const row = await db('pesanan as p')
    .join('rincian_pesanan as r', 'r.pesanan_id', 'p.id')
    .where('r.jenis_tiket_id', jenisTiketId)
    .whereIn('p.status', ['pending', 'perlu_dicek', 'paid'])
    .countDistinct('p.id as total')
    .first<{ total: string | number }>();
  return Number(row?.total ?? 0);
}

export async function getAdminAcara(): Promise<PublicAcaraDto> {
  return getPublicAcara();
}

export async function updateAcara(input: UpdateAcaraInput): Promise<PublicAcaraDto> {
  const current = await getAcaraRow();
  const now = new Date();

  const tanggalMulai = input.tanggalMulai ? new Date(input.tanggalMulai) : current.tanggal_mulai;
  const tanggalSelesai = input.tanggalSelesai
    ? new Date(input.tanggalSelesai)
    : current.tanggal_selesai;
  if (tanggalSelesai.getTime() < tanggalMulai.getTime()) {
    throw new ValidationError('Tanggal selesai tidak boleh sebelum tanggal mulai.');
  }

  const bukaAt =
    input.penjualanBukaAt === undefined
      ? current.penjualan_buka_at
      : input.penjualanBukaAt === null
        ? null
        : new Date(input.penjualanBukaAt);
  const tutupAt =
    input.penjualanTutupAt === undefined
      ? current.penjualan_tutup_at
      : input.penjualanTutupAt === null
        ? null
        : new Date(input.penjualanTutupAt);

  if (bukaAt && tutupAt && tutupAt.getTime() <= bukaAt.getTime()) {
    throw new ValidationError('Waktu tutup penjualan harus setelah waktu buka penjualan.');
  }

  const updates: Record<string, unknown> = {
    tanggal_mulai: tanggalMulai,
    tanggal_selesai: tanggalSelesai,
    penjualan_buka_at: bukaAt,
    penjualan_tutup_at: tutupAt,
    updated_at: now,
  };

  if (input.nama !== undefined) updates.nama = input.nama;
  if (input.deskripsi !== undefined) updates.deskripsi = input.deskripsi;
  if (input.lokasi !== undefined) updates.lokasi = input.lokasi;
  if (input.alamat !== undefined) updates.alamat = input.alamat || null;
  if (input.qrisNama !== undefined) updates.qris_nama = input.qrisNama || null;
  if (input.whatsappAdmin !== undefined) updates.whatsapp_admin = input.whatsappAdmin || null;
  if (input.expiryHours !== undefined) updates.expiry_hours = input.expiryHours;
  if (input.aktif !== undefined) updates.aktif = input.aktif;

  await db('acara').where({ id: current.id }).update(updates);
  return getAdminAcara();
}

export async function saveQrisImage(buffer: Buffer): Promise<PublicAcaraDto> {
  const kind = detectImage(buffer);
  if (!kind) {
    throw new ValidationError('File QRIS harus berupa gambar JPG atau PNG yang valid.');
  }
  const current = await getAcaraRow();
  const filename = saveImage(QRIS_DIR, buffer, kind);
  if (current.qris_image_path) {
    removeFileSafe(resolveStoredFile(QRIS_DIR, current.qris_image_path) ?? '');
  }
  await db('acara')
    .where({ id: current.id })
    .update({ qris_image_path: filename, updated_at: new Date() });
  return getAdminAcara();
}

export async function getQrisImagePath(): Promise<string> {
  const row = await getAcaraRow();
  if (!row.qris_image_path) {
    throw new NotFoundError('Gambar QRIS belum diatur.');
  }
  const filePath = resolveStoredFile(QRIS_DIR, row.qris_image_path);
  if (!filePath) {
    throw new NotFoundError('Gambar QRIS belum diatur.');
  }
  return filePath;
}

export async function listAdminJenisTiket(): Promise<AdminJenisTiketDto[]> {
  const [jenisTiket, paket] = await Promise.all([listJenisTiketRows(), listPaketIsiRows()]);
  const result: AdminJenisTiketDto[] = [];
  for (const item of jenisTiket) {
    const dto: AdminJenisTiketDto = {
      ...toPublicJenisTiket(item, paket),
      kuota: item.kuota,
    };
    if (item.kode === 'futsal') {
      dto.terpakai = await countFutsalActiveTeams(item.id);
    }
    result.push(dto);
  }
  return result;
}

export async function updateJenisTiket(
  id: string,
  input: UpdateJenisTiketInput,
): Promise<AdminJenisTiketDto> {
  const row = await db<JenisTiketRow>('jenis_tiket').where({ id }).first();
  if (!row) {
    throw new NotFoundError('Jenis tiket tidak ditemukan.');
  }

  if (row.kode === 'futsal') {
    if (input.kuota === null) {
      throw new ValidationError('Kuota futsal wajib diisi.');
    }
    if (input.kuota !== undefined) {
      const activeTeams = await countFutsalActiveTeams(row.id);
      if (input.kuota < activeTeams) {
        throw new ConflictError(
          `Kuota tidak dapat dikurangi di bawah jumlah tim aktif (${activeTeams} tim).`,
        );
      }
    }
  }

  const updates: Record<string, unknown> = { updated_at: new Date() };
  if (input.nama !== undefined) updates.nama = input.nama;
  if (input.deskripsi !== undefined) updates.deskripsi = input.deskripsi || null;
  if (input.harga !== undefined) updates.harga = input.harga;
  if (input.kuota !== undefined) updates.kuota = input.kuota;
  if (input.aktif !== undefined) updates.aktif = input.aktif;

  await db('jenis_tiket').where({ id }).update(updates);

  const [jenisTiket, paket] = await Promise.all([listJenisTiketRows(), listPaketIsiRows()]);
  const updated = jenisTiket.find((item) => item.id === id);
  if (!updated) {
    throw new NotFoundError('Jenis tiket tidak ditemukan.');
  }
  const dto: AdminJenisTiketDto = {
    ...toPublicJenisTiket(updated, paket),
    kuota: updated.kuota,
  };
  if (updated.kode === 'futsal') {
    dto.terpakai = await countFutsalActiveTeams(updated.id);
  }
  return dto;
}

export async function getJenisTiketById(id: string): Promise<JenisTiketRow | undefined> {
  return db<JenisTiketRow>('jenis_tiket').where({ id }).first();
}

