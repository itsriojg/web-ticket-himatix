# PRD Web Tiket Exporia

Dokumen ini merangkum kebutuhan produk dari PRD Web Tiket Exporia versi 1 tanggal 8 Desember 2026 yang diimplementasikan di HIMATIX.

## Tujuan

Menyediakan web penjualan tiket digital untuk Exporia HIMATIF 2027 dengan perkiraan 100 sampai 200 pembeli. Pembeli membayar lewat QRIS statis milik bendahara, lalu mendapat QR tiket yang dipindai saat acara sebagai absensi.

## Pengguna

1. Pembeli adalah mahasiswa dan kampus lain boleh ikut, tanpa akun atau login.
2. Admin Litbang login ke dashboard individual untuk verifikasi pembayaran dan mengelola data.
3. Petugas scan membuka halaman scan di HP saat acara.

## Produk

1. Tiket Seminar Nasional untuk per orang dengan satu QR, tanpa batas kuota, dan harga seed Rp50.000.
2. Tiket Malam Puncak untuk per orang dengan satu QR, tanpa batas kuota, dan harga seed Rp75.000.
3. Tiket Terusan Seminar dan Malam Puncak untuk per orang dengan dua QR untuk masing-masing sesi, tanpa batas kuota, dan harga seed Rp110.000.
4. Tiket Lomba Futsal untuk per tim berisi lima pemain dengan satu QR per pemain, kuota maksimal delapan tim, dan harga seed Rp120.000 per tim.

Harga, kuota, dan status aktif bisa diubah admin dari dashboard. Futsal selalu dipesan terpisah dari tiket lain.

## Alur utama

1. Pembeli memilih tiket dan jumlah. Khusus futsal, pembeli mengisi nama tim dan lima anggota.
2. Pembeli mengisi nama, NIM, prodi, asal kampus opsional, lalu menjawab CAPTCHA.
3. Sistem membuat kode pesanan, link unik, nominal berupa harga ditambah kode unik 100 sampai 999, lalu menampilkan QRIS.
4. Pembeli membayar lalu mengunggah bukti JPG atau PNG.
5. Admin mencocokkan bukti dengan mutasi lalu mengubah status menjadi paid.
6. Sistem menerbitkan QR dan QR hanya tampil di Tiket Saya setelah status paid.
7. Pembeli membuka Tiket Saya lewat link unik atau kode pesanan ditambah NIM.
8. Petugas memindai QR di hari acara dan kehadiran tercatat otomatis.

## Aturan bisnis

1. Status pesanan terdiri dari pending, perlu_dicek, paid, expired, dan cancelled.
2. Pesanan tanpa bukti bayar kedaluwarsa otomatis dengan default 24 jam, sedangkan pesanan berbukti tidak kedaluwarsa.
3. Slot futsal ditahan sejak pesanan dibuat dan dilepas saat pesanan expired atau cancelled. Pengecekan kuota berjalan dalam satu transaksi database.
4. Setiap NIM maksimal memiliki tiga pesanan pending.
5. Dashboard admin default hanya menampilkan pesanan yang sudah memiliki bukti bayar.
6. Satu tiket sama dengan satu QR rahasia acak. QR hanya sekali pakai, pengecekan dan penandaan bersifat atomik, dan QR Terusan terikat sesi masing-masing.
7. Ganti pemain futsal membuat pemain lama nonaktif, QR lama void, dan pemain baru mendapat QR baru.

## Keamanan

Backend adalah satu-satunya pihak yang mengakses database. Query memakai prepared statement dan semua input divalidasi ulang di backend. Password admin memakai Argon2. User database non-root. Sesi admin dicek di backend setiap request. Link Tiket Saya berupa token acak panjang. Unggah file hanya JPG atau PNG dengan batas ukuran, nama file acak, dan akses privat. Tersedia CAPTCHA, rate limit, kewajiban HTTPS untuk kamera scan, dan backup database.
