import type { Knex } from 'knex';
import { hashPassword } from '../../utils/password';

export const DEMO_ADMIN_PASSWORD = 'Password123!';

const acaraId = '00000000-0000-4000-f000-000000000001';

const jenisTiketSeed = [
  {
    id: '00000000-0000-4000-e000-000000000001',
    kode: 'seminar',
    nama: 'Seminar Nasional',
    deskripsi:
      'Akses Seminar Nasional "Build Your Future in the Digital Era" di Kampus Universitas Tangerang Raya, Sabtu 23 Januari 2027. Satu tiket untuk satu orang dengan satu QR.',
    harga: 50000,
    kuota: null,
    urutan: 1,
  },
  {
    id: '00000000-0000-4000-e000-000000000002',
    kode: 'malam_puncak',
    nama: 'Malam Puncak',
    deskripsi:
      'Akses Malam Puncak Exporia HIMATIF 2027 di Kampus Universitas Tangerang Raya, Minggu 24 Januari 2027. Satu tiket untuk satu orang dengan satu QR.',
    harga: 75000,
    kuota: null,
    urutan: 2,
  },
  {
    id: '00000000-0000-4000-e000-000000000003',
    kode: 'terusan',
    nama: 'Tiket Terusan (Seminar + Malam Puncak)',
    deskripsi:
      'Hemat! Satu tiket terusan untuk Seminar Nasional (23 Januari) dan Malam Puncak (24 Januari). Mendapat dua QR, masing-masing satu per sesi.',
    harga: 110000,
    kuota: null,
    urutan: 3,
  },
  {
    id: '00000000-0000-4000-e000-000000000004',
    kode: 'futsal',
    nama: 'Lomba Futsal (per tim)',
    deskripsi:
      'Pendaftaran satu tim futsal (5 anggota) untuk pertandingan di Futsal King 2, Sabtu 23 Januari 2027. Setiap pemain mendapat satu QR untuk absensi. Kuota maksimal 8 tim.',
    harga: 120000,
    kuota: 8,
    urutan: 4,
  },
];

const adminSeed = [
  {
    id: '00000000-0000-4000-a000-000000000001',
    nama: 'Admin Litbang',
    email: 'admin@himatix.dev',
    role: 'admin',
  },
  {
    id: '00000000-0000-4000-a000-000000000002',
    nama: 'Petugas Scan',
    email: 'petugas@himatix.dev',
    role: 'petugas',
  },
];

export async function runDevelopmentSeed(db: Knex): Promise<void> {
  const now = new Date();
  const passwordHash = await hashPassword(DEMO_ADMIN_PASSWORD);

  await db('acara')
    .insert({
      id: acaraId,
      nama: 'Exporia HIMATIF 2027',
      slug: 'exporia-himatif-2027',
      deskripsi:
        'Exporia HIMATIF 2027 adalah rangkaian kegiatan HIMATIF Universitas Tangerang Raya yang menggabungkan Seminar Nasional, Lomba Futsal, Lomba Cerdas Cermat, dan Malam Puncak. Mengusung tema "Mengembangkan Potensi Generasi Muda melalui Inovasi, Kompetisi, dan Kebersamaan di Era Digital".\n\nSeminar Nasional dan Lomba Futsal dilaksanakan pada Sabtu, 23 Januari 2027. Seminar bertempat di Kampus Universitas Tangerang Raya, sedangkan Lomba Futsal bertempat di Futsal King 2, Jl. Aria Jaya Santika, Tigaraksa. Malam Puncak dilaksanakan pada Minggu, 24 Januari 2027 di Kampus Universitas Tangerang Raya.\n\nPembeli tidak perlu membuat akun. Pilih tiket, isi data, bayar melalui QRIS statis sesuai nominal + kode unik, lalu unggah bukti bayar. Tiket QR akan muncul setelah pembayaran diverifikasi admin.',
      tanggal_mulai: new Date('2027-01-23T00:00:00+07:00'),
      tanggal_selesai: new Date('2027-01-24T23:59:59+07:00'),
      lokasi: 'Kampus Universitas Tangerang Raya (UNTARA)',
      alamat: 'Universitas Tangerang Raya, Tangerang, Banten',
      qris_image_path: null,
      qris_nama: 'Bendahara Exporia HIMATIF 2027',
      whatsapp_admin: '6281234567890',
      expiry_hours: 24,
      penjualan_buka_at: null,
      penjualan_tutup_at: null,
      aktif: true,
      created_at: now,
      updated_at: now,
    })
    .onConflict('id')
    .merge([
      'nama',
      'slug',
      'deskripsi',
      'tanggal_mulai',
      'tanggal_selesai',
      'lokasi',
      'alamat',
      'qris_nama',
      'whatsapp_admin',
      'expiry_hours',
      'aktif',
      'updated_at',
    ]);

  await db('jenis_tiket')
    .insert(
      jenisTiketSeed.map((ticket) => ({
        ...ticket,
        acara_id: acaraId,
        aktif: true,
        created_at: now,
        updated_at: now,
      })),
    )
    .onConflict('id')
    .merge([
      'acara_id',
      'kode',
      'nama',
      'deskripsi',
      'harga',
      'kuota',
      'urutan',
      'updated_at',
    ]);

  await db('paket_isi')
    .insert([
      {
        id: '00000000-0000-4000-e100-000000000001',
        jenis_tiket_id: '00000000-0000-4000-e000-000000000003',
        sesi: 'seminar',
        nama_sesi: 'Seminar Nasional',
        urutan: 1,
      },
      {
        id: '00000000-0000-4000-e100-000000000002',
        jenis_tiket_id: '00000000-0000-4000-e000-000000000003',
        sesi: 'malam_puncak',
        nama_sesi: 'Malam Puncak',
        urutan: 2,
      },
    ])
    .onConflict('id')
    .merge(['jenis_tiket_id', 'sesi', 'nama_sesi', 'urutan']);

  await db('admin')
    .insert(
      adminSeed.map((admin) => ({
        ...admin,
        password_hash: passwordHash,
        aktif: true,
        last_login_at: null,
        created_at: now,
        updated_at: now,
      })),
    )
    .onConflict('id')
    .merge(['nama', 'email', 'password_hash', 'role', 'aktif', 'updated_at']);
}
