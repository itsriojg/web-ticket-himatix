# HIMATIX Web Tiket Exporia HIMATIF 2027

HIMATIX adalah website penjualan tiket digital untuk Exporia HIMATIF 2027 yang terdiri dari Seminar Nasional, Lomba Futsal, dan Malam Puncak. Pembeli tidak perlu membuat akun. Pembeli cukup memilih tiket, membayar QRIS statis sesuai nominal ditambah kode unik, mengunggah bukti bayar, lalu tiket QR terbit setelah admin memverifikasi pembayaran.

## Fitur pembeli

1. Pilihan tiket Seminar Nasional, Malam Puncak, Tiket Terusan dengan dua QR untuk Seminar dan Malam Puncak, serta Lomba Futsal per tim berisi lima pemain.
2. Form pemesanan dengan validasi backend dan CAPTCHA.
3. Nominal unik dari harga tiket ditambah kode unik 100 sampai 999.
4. Halaman pembayaran berisi QRIS statis, kode pesanan, link unik, hitungan batas waktu, dan unggah bukti JPG atau PNG.
5. Halaman Tiket Saya yang bisa dibuka lewat link unik atau kode pesanan ditambah NIM. QR hanya muncul setelah status pesanan paid.
6. Tombol WhatsApp melayang di semua halaman. Pesan WhatsApp di halaman pembayaran dan Tiket Saya otomatis menyertakan kode pesanan.

## Fitur dashboard admin

1. Login akun admin individual dengan role admin dan petugas.
2. Daftar pesanan default hanya menampilkan pesanan yang sudah mengunggah bukti bayar, lengkap dengan pencarian nama, NIM, kode, atau tim dan filter status.
3. Detail pesanan untuk melihat bukti bayar secara privat, mengubah status antara pending, perlu_dicek, paid, dan cancelled, menulis catatan admin, serta melihat riwayat perubahan.
4. Pengaturan acara meliputi nama, lokasi, deskripsi, batas kedaluwarsa, nomor WhatsApp, QRIS, dan tanggal buka atau tutup penjualan.
5. Pengaturan tiket meliputi harga, kuota, status aktif, dan tombol tutup pendaftaran futsal.
6. Daftar tim futsal dan ganti pemain. Pemain lama menjadi nonaktif, QR lama void, dan QR baru terbit.
7. Daftar kode pesanan paid beserta QR untuk cadangan offline dengan opsi salin, cetak, dan unduh JSON.
8. Halaman scan QR memakai kamera yang butuh HTTPS atau localhost, input kode manual, ringkasan kehadiran, dan riwayat scan terbaru.

## Aturan bisnis

1. Lomba futsal maksimal delapan tim dan bisa diubah admin. Slot ditahan sejak pesanan dibuat lalu dilepas saat pesanan kedaluwarsa atau dibatalkan. Pengecekan kuota berjalan dalam satu transaksi database dengan row lock.
2. Pesanan pending tanpa bukti bayar kedaluwarsa otomatis dengan default 24 jam. Pesanan yang sudah mengunggah bukti tidak kedaluwarsa.
3. Setiap NIM maksimal punya tiga pesanan pending.
4. Satu tiket mendapat satu QR, Tiket Terusan mendapat dua QR untuk dua sesi, dan futsal mendapat satu QR per pemain.
5. QR terikat sesi seminar, malam_puncak, atau futsal, dibuat acak, dan hanya bisa dipindai satu kali secara atomik.
6. Admin yang mengubah status tercatat di pesanan_status_log.
7. Futsal selalu dipesan terpisah dari tiket lain. Satu pesanan futsal sama dengan satu tim berisi lima anggota.

## Teknologi

Frontend memakai React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, qrcode, dan jsqr.

Backend memakai Node.js, Express 5, TypeScript, Knex, MySQL 8.4, Zod, Argon2, JWT cookie, multer, express-rate-limit, dan pino.

Infrastruktur lokal memakai Docker Compose dengan MySQL di port 3307 dan Redis di port 6379. Database bernama db_exporia dengan user aplikasi non-root bernama exporia.

## Menjalankan di laptop tim

Prasyarat yang dibutuhkan adalah Node.js 20 atau lebih baru, npm, Docker, dan Git.

Ikuti langkah berikut untuk pertama kali.

1. Clone branch feat/exporia lalu masuk ke foldernya.

```bash
git clone -b feat/exporia https://github.com/Minn865/HIMATIX-main.git himatix
cd himatix
```

2. Install semua dependency.

```bash
npm install
```

3. Salin konfigurasi environment backend lalu isi JWT_ACCESS_SECRET dengan teks acak minimal 32 karakter.

```bash
cp backend/.env.example backend/.env
```

4. Salin konfigurasi environment frontend.

```bash
cp frontend/.env.example frontend/.env
```

Isi frontend/.env tetap seperti contoh, yaitu VITE_API_BASE_URL=http://localhost:5000/api/v1.

5. Nyalakan MySQL dan Redis lewat Docker Compose, lalu tunggu sampai keduanya healthy.

```bash
docker compose up -d
docker compose ps
```

6. Jalankan migration dan seed data Exporia.

```bash
npm run setup
```

Perintah npm run setup menjalankan migration lalu seed. Seed boleh diulang karena memakai upsert dan tidak menghapus pesanan.

7. Jalankan backend dan frontend.

```bash
npm run dev
```

Buka http://localhost:5173 di browser.

## Akun demo

1. Admin dengan email admin@himatix.dev dan password Password123!
2. Petugas scan dengan email petugas@himatix.dev dan password Password123!

Login admin ada di http://localhost:5173/admin/login. Petugas hanya bisa membuka halaman scan.

Gambar QRIS belum terisi pada seed. Sebelum mencoba pembayaran, buka Dashboard lalu menu Tiket dan Acara, lalu unggah gambar QRIS asli. Ganti juga nomor WhatsApp admin contoh 6281234567890 dengan nomor asli.

## Alur uji cepat untuk tim

1. Buka halaman utama, pilih pesan tiket, isi data pembeli, dan jawab CAPTCHA.
2. Di halaman pembayaran, salin kode pesanan lalu unggah bukti bayar berupa gambar JPG atau PNG.
3. Masuk dashboard admin, buka menu Pesanan, buka pesanan tadi, lalu ubah status menjadi paid.
4. Buka halaman Tiket Saya, masukkan kode pesanan dan NIM, lalu pastikan QR tiket muncul.
5. Masuk menu Scan, pilih sesi yang sesuai, lalu scan QR. Scan ulang dengan QR yang sama harus ditolak.
6. Coba menu Futsal untuk ganti pemain, menu Offline untuk melihat daftar kode pesanan paid, dan tombol tutup pendaftaran futsal.
7. Untuk mengulang data dari awal, jalankan npm run db:reset.

## Perintah penting

```bash
npm run dev
npm run setup
npm run build
npm run typecheck
npm run lint
npm run test
npm run db:migrate
npm run db:seed
npm run db:reset
```

Keterangan singkat. npm run dev menjalankan backend dan frontend. npm run setup menjalankan migration lalu seed. npm run build membangun backend dan frontend untuk production. npm run typecheck memeriksa tipe seluruh workspace. npm run lint menjalankan ESLint. npm run test menjalankan test backend dengan Vitest dan database test. npm run db:migrate menjalankan migration. npm run db:seed mengisi seed development. npm run db:reset menghapus lalu membangun ulang database development beserta seed.

Test backend membutuhkan MySQL di port 3307 dan memakai database terpisah bernama db_exporia_test. Detailnya ada di docs/DEVELOPMENT.md.

## Struktur proyek

1. backend/src berisi kode API dengan folder config, database, middleware, modules, dan utils.
2. backend/storage/bukti dan backend/storage/qris berisi file privat yang tidak dilacak Git.
3. database/migrations berisi sebelas migration tabel Exporia.
4. docs berisi dokumentasi API, ERD, keamanan, development, progress, dan PRD.
5. frontend/src berisi halaman publik dan dashboard admin.

## Dokumentasi lain

1. docs/API.md berisi daftar endpoint.
2. docs/ERD.md berisi relasi tabel.
3. docs/SECURITY.md berisi keputusan keamanan.
4. docs/DEVELOPMENT.md berisi setup, testing, dan troubleshooting.
5. docs/PROGRESS.md berisi status implementasi.
6. docs/PRD.md berisi ringkasan kebutuhan produk Exporia.

## Checklist sebelum publik

### Wajib

1. Unggah gambar QRIS asli lewat dashboard.
2. Ganti nomor WhatsApp admin contoh dengan nomor asli.
3. Pastikan data acara, harga, kuota, dan jadwal sudah final.
4. Ganti password akun admin dan petugas demo, lalu hapus akun yang tidak dipakai.
5. Deploy frontend dan backend ke domain dengan HTTPS.
6. Isi environment production dengan CORS_ORIGINS, APP_URL, dan JWT_ACCESS_SECRET baru.
7. Pastikan folder backend/storage disimpan di volume persisten.
8. Siapkan backup rutin database db_exporia.
9. Siapkan panitia yang standby memverifikasi bukti bayar dan mengubah status menjadi paid.

### Disarankan

1. Tambahkan OG image dan meta berbagi link supaya preview WhatsApp menarik.
2. Tambahkan robots.txt dan sitemap.
3. Uji halaman di HP beneran, terutama halaman pembayaran, Tiket Saya, dan scan lewat HTTPS.
4. Tambahkan informasi kontak panitia, kebijakan refund, dan penjelasan data pribadi yang disimpan.
5. Lakukan uji beban ringan sebelum penjualan dibuka.
