# ERD HIMATIX Exporia

Database yang dipakai adalah db_exporia dengan MySQL 8.4. Semua ID memakai CHAR(36) atau UUID. Tabel captcha bersifat sementara.

## Relasi utama

1. acara memiliki banyak jenis_tiket.
2. jenis_tiket memiliki banyak paket_isi untuk menentukan sesi yang tercakup.
3. jenis_tiket dipakai di rincian_pesanan dan tiket.
4. pesanan memiliki banyak rincian_pesanan, banyak tiket, dan opsional satu tim_futsal.
5. tim_futsal memiliki lima anggota_tim.
6. tiket bisa terhubung ke anggota_tim dan ke admin yang melakukan scan.
7. pesanan memiliki banyak pesanan_status_log yang mencatat admin pelaku perubahan.

## Tabel acara

Menyimpan satu baris konfigurasi acara Exporia dan pengaturan penjualan.

Field yang tersedia adalah id sebagai primary key, nama, slug, deskripsi, lokasi, alamat, tanggal_mulai, tanggal_selesai, qris_image_path nullable, qris_nama nullable, whatsapp_admin nullable, expiry_hours dengan default 24, penjualan_buka_at nullable, penjualan_tutup_at nullable, dan aktif.

## Tabel jenis_tiket

Menyimpan jenis tiket seminar, malam_puncak, terusan, dan futsal. Field yang tersedia adalah id, acara_id, kode, nama, deskripsi, harga, kuota yang null berarti tanpa batas, aktif, dan urutan.

## Tabel paket_isi

Menyimpan sesi yang tercakup dalam sebuah paket seperti Tiket Terusan. Field yang tersedia adalah id, jenis_tiket_id, sesi, nama_sesi, dan urutan.

## Tabel admin

Menyimpan akun admin individual. Field yang tersedia adalah id, nama, email unik, password_hash Argon2, role admin atau petugas, aktif, dan last_login_at.

## Tabel pesanan

Menyimpan transaksi pembeli tanpa akun. Field yang tersedia adalah id, kode_pesanan unik, link_token unik, nama, nim, prodi, asal_kampus, nominal, kode_unik 100 sampai 999, total_nominal, bukti_bayar berisi nama file acak, bukti_uploaded_at, status pending atau perlu_dicek atau paid atau expired atau cancelled, expired_at, verified_by, verified_at, dan catatan_admin.

## Tabel rincian_pesanan

Menyimpan item tiket dalam pesanan. Field yang tersedia adalah id, pesanan_id, jenis_tiket_id, qty, harga_satuan, dan subtotal. Harga dikunci saat pesanan dibuat.

## Tabel tim_futsal dan anggota_tim

Satu pesanan futsal memiliki satu tim_futsal dengan field id, pesanan_id, dan nama_tim. Tabel anggota_tim berisi lima pemain awal dengan field id, tim_futsal_id, nama, nim, prodi, peran kapten atau pemain, aktif, dan urutan. Saat ganti pemain, baris lama menjadi aktif=false dan baris baru ditambahkan.

## Tabel tiket

Menyimpan satu baris per QR dengan field id, pesanan_id, jenis_tiket_id, anggota_tim_id nullable, sesi, kode_qr unik dan acak, status active atau used atau void, scanned_at, dan scanned_by. QR baru dibuat saat status pesanan berubah menjadi paid.

## Tabel pesanan_status_log

Menyimpan jejak perubahan status dengan field id, pesanan_id, admin_id nullable untuk sistem atau pembeli, dari_status, ke_status, catatan, dan created_at.

## Tabel captcha

Menyimpan CAPTCHA sekali pakai dengan field id, jawaban_hash SHA-256, expired_at, dan used_at.

## Aturan integritas

1. Slot futsal dihitung dari pesanan berstatus pending, perlu_dicek, atau paid yang memuat tiket futsal.
2. Kedaluwarsa otomatis hanya menyentuh pesanan pending dengan bukti_bayar NULL.
3. Scan QR memakai transaksi dengan FOR UPDATE lalu update bersyarat status active.
4. Pergantian pemain futsal dan pembuatan pesanan memakai lock pada baris acara atau pesanan supaya konsisten saat konkurensi.
