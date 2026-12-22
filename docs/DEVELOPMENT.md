# DEVELOPMENT HIMATIX Exporia

## Prasyarat

1. Node.js 20 atau lebih baru.
2. npm 10 atau lebih baru.
3. Docker dan Docker Compose.
4. Git.

## Setup pertama kali

1. Clone branch feat/exporia lalu masuk ke foldernya.

```bash
git clone -b feat/exporia https://github.com/Minn865/HIMATIX-main.git himatix
cd himatix
```

2. Install dependency.

```bash
npm install
```

3. Salin environment backend lalu isi JWT_ACCESS_SECRET dengan teks acak minimal 32 karakter.

```bash
cp backend/.env.example backend/.env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

4. Salin environment frontend.

```bash
cp frontend/.env.example frontend/.env
```

Isi frontend/.env adalah VITE_API_BASE_URL=http://localhost:5000/api/v1.

5. Nyalakan MySQL dan Redis.

```bash
docker compose up -d
docker compose ps
```

Pastikan himatix-mysql dan himatix-redis berstatus healthy.

6. Jalankan migration dan seed.

```bash
npm run setup
```

7. Jalankan development.

```bash
npm run dev
```

API berjalan di http://localhost:5000/api/v1 dan web berjalan di http://localhost:5173.

Default Docker Compose memakai MySQL 8.4 di 127.0.0.1 port 3307 dengan database db_exporia dan user exporia dengan password exporia_local_password. Redis 7 berjalan di 127.0.0.1 port 6379. Volume persistennya adalah exporia_mysql_data dan exporia_redis_data.

## Akun seed development

1. Role admin dengan email admin@himatix.dev dan password Password123!
2. Role petugas dengan email petugas@himatix.dev dan password Password123!

Seed juga membuat acara Exporia HIMATIF 2027 dan empat jenis tiket, yaitu Seminar Rp50.000, Malam Puncak Rp75.000, Terusan Rp110.000, dan Futsal Rp120.000 per tim dengan kuota 8. Gambar QRIS harus diunggah melalui dashboard.

## Scripts

1. npm run dev menjalankan API dan web bersamaan.
2. npm run dev:api menjalankan backend dengan tsx watch.
3. npm run dev:web menjalankan frontend dengan Vite.
4. npm run setup menjalankan migration lalu seed.
5. npm run build membangun backend dan frontend.
6. npm run typecheck memeriksa tipe seluruh workspace.
7. npm run lint menjalankan ESLint seluruh workspace.
8. npm run test menjalankan test backend dengan Vitest.
9. npm run db:migrate menjalankan migration.
10. npm run db:rollback melakukan rollback batch migration terakhir.
11. npm run db:seed mengisi ulang data development.
12. npm run db:reset melakukan rollback semua migration, migrate ulang, lalu seed dan hanya boleh di non-production.

## Test backend

```bash
npm run test
```

Test memakai database terpisah db_exporia_test di MySQL port 3307 dan otomatis menyiapkan serta membersihkan data di tests/global-setup.ts.

Script test memakai kredensial root MySQL lewat DB_TEST_ADMIN_USER dan DB_TEST_ADMIN_PASSWORD untuk menyiapkan database test dan memberi akses ke user exporia. Aplikasi tetap memakai user non-root.

Cakupan test meliputi CAPTCHA sekali pakai, batas tiga pending per NIM, kode unik 100 sampai 999, validasi form, unggah bukti, pesanan berbukti yang tidak kedaluwarsa, expiry dan pelepasan slot, sepuluh pendaftaran futsal paralel dengan maksimal delapan sukses, enam scan paralel QR yang sama dengan satu sukses, sesi Terusan, ganti pemain futsal, RBAC petugas, kode offline, dan unggah QRIS.

Test membutuhkan sekitar satu sampai dua menit karena menguji konkurensi database.

## Menambah migration

Buat file baru di database/migrations dengan urutan timestamp, lalu jalankan npm run db:migrate.

Koneksi Knex memakai konfigurasi di backend/src/database/knex.ts. Helper migration dan database memakai DATABASE_URL bila diisi, dan jika kosong memakai komponen DB_*.

## Catatan pengembangan

1. Frontend development di port 5173 dan API di port 5000 berbeda origin. Cookie admin memakai credentials include dan CORS whitelist di CORS_ORIGINS. Pastikan origin frontend tercantum.
2. Bukti bayar di dashboard diambil sebagai Blob lewat api.getBlob, bukan img src langsung, karena aturan SameSite cookie.
3. Kamera scan dengan jsqr membutuhkan HTTPS atau localhost. Jika diakses lewat IP HTTP biasa, gunakan input kode manual.
4. Folder backend/storage/bukti dan backend/storage/qris tidak boleh dipublikasikan sebagai static file.
5. Untuk production, set NODE_ENV=production, pakai HTTPS, pastikan cookie secure, ganti kredensial seed, dan siapkan backup rutin.
