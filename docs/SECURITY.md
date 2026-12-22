# SECURITY HIMATIX Exporia

## Autentikasi dan otorisasi admin

1. Akun admin individual tersimpan di tabel admin dan password di-hash memakai Argon2.
2. Login menerbitkan JWT yang disimpan di cookie httpOnly bernama exporia_admin_session dengan sameSite lax dan secure di production. Header Authorization Bearer juga diterima untuk kebutuhan tooling, tetapi browser memakai cookie.
3. Setiap request admin memeriksa ulang token, keberadaan akun, dan status aktif di database.
4. Role admin mendapat akses dashboard lengkap, sedangkan role petugas hanya mendapat endpoint scan. Endpoint dashboard memakai middleware authorizeAdmin untuk role admin.
5. Perubahan status pesanan mencatat admin_id di pesanan_status_log.

## Akses data pembeli

1. Pembeli tidak punya akun. Detail pesanan membutuhkan header X-Order-Token berupa link token acak panjang atau login admin.
2. Halaman Tiket Saya dapat dibuka lewat link unik atau kombinasi kode pesanan dan NIM, bukan NIM saja.
3. Perbandingan token memakai constant-time compare.

## Database

1. Semua akses database melalui backend dan frontend tidak terhubung langsung ke MySQL.
2. Query memakai Knex query builder dengan binding parameter atau prepared statement untuk menghindari SQL injection.
3. Aplikasi terhubung memakai user MySQL khusus non-root bernama exporia. Kredensial root hanya dipakai test runner untuk membuat database test.
4. Validasi input dilakukan ulang di backend dengan Zod memakai schema terpisah untuk body, params, dan query.

## Unggah file

1. Bukti bayar hanya JPG atau PNG yang dicek MIME dan magic bytes, maksimal 5 MB, disimpan di backend/storage/bukti di luar folder public dan tidak dilacak Git, dengan nama file UUID dan permission 0640.
2. Bukti bayar hanya dapat diakses lewat endpoint admin terautentikasi GET /admin/pesanan/:id/bukti dan dikirim dengan Cache-Control no-store.
3. QRIS hanya JPG atau PNG maksimal 2 MB, disimpan di backend/storage/qris, dan diakses lewat endpoint gambar QRIS publik, bukan static directory.
4. Tidak ada static file serving untuk folder storage.

## CAPTCHA dan anti-abuse

1. CAPTCHA dibuat server dalam bentuk SVG, disimpan sebagai hash SHA-256, berlaku lima menit, dan sekali pakai. Jawaban salah juga menghanguskan CAPTCHA.
2. Setiap NIM maksimal memiliki tiga pesanan pending.
3. Rate limit per endpoint berlaku untuk login admin berdasarkan IP dan email, CAPTCHA, pembuatan pesanan, unggah bukti, lookup Tiket Saya, scan, dan pembacaan publik.
4. Pesanan pending tanpa bukti kedaluwarsa otomatis dan slot futsal terlepas saat expiry.

## Integritas transaksi

1. Kuota futsal dicek dalam satu transaksi dengan SELECT FOR UPDATE pada baris acara.
2. Scan QR atomik memakai transaksi, FOR UPDATE, dan update bersyarat status active. Satu QR hanya bisa berpindah dari active ke used satu kali.
3. QR terikat sesi. QR void dari pemain yang diganti atau pesanan yang dibatalkan akan ditolak.
4. QR dibuat acak, non-berurutan, dan unik.

## Operasional

1. Jalankan aplikasi di belakang HTTPS di production. Kamera scan membutuhkan secure context berupa HTTPS atau localhost.
2. Atur JWT_ACCESS_SECRET acak minimal 32 karakter di setiap environment dan jangan pernah commit file .env.
3. Ganti password akun admin demo sebelum production dan batasi akses dashboard.
4. Backup database db_exporia dan folder backend/storage sebelum serta selama penjualan.
5. Daftar kode offline di /admin/offline-paid bersifat sensitif dan jangan dibagikan ke publik.
