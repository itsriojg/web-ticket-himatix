# PROGRESS HIMATIX Exporia

## Status

Implementasi fitur utama selesai dan seluruh test backend lulus.

## Backend

1. Skema baru Exporia dengan tabel acara, jenis_tiket, paket_isi, admin, pesanan, rincian_pesanan, tim_futsal, anggota_tim, tiket, pesanan_status_log, dan captcha.
2. Seed acara Exporia HIMATIF 2027, empat jenis tiket, dan dua akun admin.
3. API publik untuk acara, jenis tiket, QRIS, CAPTCHA, pembuatan pesanan, detail pesanan bertoken, unggah bukti, lookup kode dan NIM, serta Tiket Saya lewat link unik.
4. Aturan bisnis kode unik 100 sampai 999, maksimal tiga pending per NIM, expiry otomatis dengan bukti yang mencegah expiry, kuota futsal delapan tim secara transaksional, dan futsal yang terpisah dari tiket lain.
5. Pembuatan QR setelah status paid dengan satu QR per tiket, dua QR per sesi untuk Terusan, dan satu QR per pemain futsal.
6. Auth admin memakai Argon2 dan JWT cookie httpOnly dengan role admin dan petugas serta pengecekan status aktif setiap request.
7. API dashboard untuk overview, daftar pesanan default hanya yang berbukti, detail dengan bukti privat, ubah status dengan catatan dan log admin, kelola acara dan tiket dan QRIS, tim futsal dan ganti pemain, serta kode offline.
8. Scan QR atomik sekali pakai dengan validasi sesi, ringkasan kehadiran, dan scan terbaru.
9. Test integrasi backend berjumlah 34 test yang semuanya lulus.

## Frontend

1. Landing page Exporia berisi info acara, tiket, alur, jadwal, FAQ, dan tombol WhatsApp melayang.
2. Form pesanan reguler untuk memilih tiket dan jumlah, mengisi data pembeli, dan CAPTCHA. Form futsal berisi data tim dan lima pemain dengan CAPTCHA.
3. Halaman pembayaran berisi QRIS, nominal dan kode unik, hitungan waktu, unggah bukti, salin kode dan link, serta bantuan WhatsApp dengan kode pesanan.
4. Halaman Tiket Saya bisa dibuka lewat link unik atau kode ditambah NIM, menampilkan QR per sesi atau pemain, status scan, dan bantuan WhatsApp.
5. Dashboard admin berisi login, ringkasan, daftar pesanan dengan filter dan pencarian dan opsi semua, detail pesanan dengan bukti dan ubah status dan riwayat.
6. Halaman kelola tiket dan acara termasuk unggah QRIS serta buka atau tutup penjualan.
7. Halaman tim futsal untuk melihat daftar tim, ganti pemain, dan tombol tutup atau buka pendaftaran.
8. Halaman kode offline paid dengan opsi salin, unduh JSON, dan cetak.
9. Halaman scan dengan pilihan sesi, kamera QR jsqr, input manual, ringkasan, dan scan terbaru.
10. Build, typecheck, dan lint workspace bersih dengan dua warning fast refresh bawaan komponen UI.

## Verifikasi

1. npm run test backend lulus 34 test.
2. npm run typecheck dan npm run build lulus.
3. Uji alur API end-to-end mencakup pembuatan order Terusan, unggah bukti, login admin, verifikasi paid, Tiket Saya, scan sesi benar dan salah dan duplikat, kode offline, RBAC petugas, dan unggah QRIS.

## Ide lanjutan opsional

1. Fitur ubah password admin dari dashboard.
2. Halaman kelola akun admin untuk menambah atau menonaktifkan admin lain.
3. Export daftar peserta ke CSV.
4. Kalender .ics atau pengingat acara.
