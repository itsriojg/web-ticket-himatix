# AGENT.md untuk HIMATIX Exporia

Panduan kerja untuk AI coding agent pada repositori ini.

## Identitas produk

1. HIMATIX adalah nama website, sedangkan acara yang dijual adalah Exporia HIMATIF 2027 yang terdiri dari Seminar Nasional 23 Januari 2027, Lomba Futsal 23 Januari 2027 di Futsal King 2, dan Malam Puncak 24 Januari 2027 di Kampus Universitas Tangerang Raya.
2. Jangan mengganti nama HIMATIX. Gunakan istilah Exporia HIMATIF 2027 untuk acara.
3. Bahasa UI adalah Indonesia yang ramah dan ringkas.

## Ruang lingkup

1. Pembeli tanpa akun memilih tiket lalu mengisi data dan CAPTCHA, membayar QRIS statis dengan nominal ditambah kode unik 100 sampai 999, mengunggah bukti, menerima kode pesanan dan link unik, menunggu verifikasi admin, lalu melihat QR di Tiket Saya setelah status paid.
2. Admin individual memakai Argon2 dan JWT cookie httpOnly dengan role admin dan petugas. Petugas hanya bisa mengakses scan.
3. Futsal memakai aturan satu pesanan sama dengan satu tim berisi lima pemain. Kuota delapan tim dicek memakai transaksi dan row lock. Ganti pemain membuat QR lama void.
4. Scan QR bersifat atomik sekali pakai dan terikat sesi seminar, malam_puncak, atau futsal.
5. Tombol WhatsApp melayang ada di semua halaman. Halaman pembayaran dan Tiket Saya menampilkan teks Ada kendala? Hubungi admin, dan pesan WhatsApp otomatis menyertakan kode pesanan.

## Stack dan konvensi

1. Monorepo npm workspaces berisi frontend dengan React 19, Vite, Tailwind v4, TanStack Query, dan React Router, serta backend dengan Express 5, TypeScript, Knex, MySQL 8, dan Zod.
2. Database bernama db_exporia dengan user non-root exporia. Docker Compose memakai MySQL port 3307 dan Redis port 6379.
3. Frontend memakai frontend/src/lib/api.ts dengan credentials include. Tipe bersama ada di src/types/exporia.ts.
4. Bukti bayar dan QRIS disimpan di backend/storage/bukti dan backend/storage/qris secara privat, tidak dilacak Git, dan memakai nama file UUID. Jangan pernah menyajikannya sebagai static file.
5. Backend memakai modul di backend/src/modules dengan pola routes, controller, schema, lalu service. Error ditangani lewat middleware/error.ts.
6. Query memakai Knex dengan binding parameter, dan semua input divalidasi ulang di backend memakai Zod.
7. Jangan mengembalikan file bukti bayar tanpa autentikasi admin.

## Perintah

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

## Akun demo

1. admin@himatix.dev dengan password Password123! untuk role admin.
2. petugas@himatix.dev dengan password Password123! untuk role petugas.

## Sebelum menyatakan selesai

1. Jalankan npm run typecheck, npm run lint, npm run test, dan npm run build.
2. Uji alur utama dari pesan tiket, unggah bukti, verifikasi admin, Tiket Saya, sampai scan.
3. Pastikan perubahan skema selalu disertai migration dan jangan mengandalkan sinkronisasi otomatis.
4. Jangan menambahkan simbol seperti em dash, en dash, panah, atau bullet strip pada teks dokumentasi dan UI. Gunakan kalimat yang wajar.
