# API HIMATIX Exporia

Base URL development adalah http://localhost:5000/api/v1.

Semua response memakai amplop JSON seperti berikut.

```json
{ "success": true, "data": { }, "meta": { } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }
```

Autentikasi admin memakai cookie httpOnly bernama exporia_admin_session berisi JWT. Browser harus mengirim credentials include. Frontend development berjalan di origin berbeda sehingga CORS dikonfigurasi dengan credentials.

Akses pesanan pembeli memakai header X-Order-Token berisi linkToken.

## Endpoint publik

1. GET /health mengembalikan status server dan database.
2. GET /acara mengembalikan data acara, status penjualan, daftar tiket, dan URL QRIS.
3. GET /acara/qris-image mengembalikan gambar QRIS statis dan 404 bila belum diunggah.
4. GET /jenis-tiket mengembalikan daftar jenis tiket publik.
5. GET /captcha membuat CAPTCHA baru dengan data captchaId, svg, dan expiresAt. CAPTCHA berlaku lima menit dan sekali pakai.
6. POST /pesanan membuat pesanan dengan captchaId, captchaAnswer, data pembeli, dan items. Pesanan futsal menambah data futsal.
7. GET /pesanan/:kode mengembalikan detail pesanan dan status, dengan header X-Order-Token wajib.
8. POST /pesanan/:kode/bukti mengunggah bukti bayar lewat multipart form data dengan field file berupa JPG atau PNG maksimal 5 MB, dengan header token wajib.
9. POST /tiket-saya/lookup mencari pesanan memakai kodePesanan dan nim.
10. GET /tiket-saya/:linkToken mengembalikan detail pesanan lewat link unik.

Catatan tambahan.

1. Response POST /pesanan menyertakan linkToken dan link menuju /tiket-saya?token=....
2. Field tickets hanya terisi setelah status pesanan paid.
3. Unggah bukti mengubah status pending dan pesanan yang sudah punya bukti tidak akan kedaluwarsa.

## Auth admin

1. POST /admin/auth/login bersifat publik dengan body email dan password, lalu menyetel cookie session.
2. POST /admin/auth/logout bersifat publik untuk menghapus cookie session.
3. GET /admin/auth/me bisa diakses admin dan petugas untuk melihat data admin yang sedang login.

## Dashboard admin

Endpoint berikut membutuhkan role admin. Role petugas ditolak dengan 403.

1. GET /admin/overview mengembalikan ringkasan pesanan, pendapatan, tiket, dan futsal.
2. GET /admin/pesanan mengembalikan daftar pesanan dengan query page, perPage, status, q, dan semua. Default hanya menampilkan pesanan yang punya bukti.
3. GET /admin/pesanan/:id mengembalikan detail pesanan beserta riwayat status.
4. GET /admin/pesanan/:id/bukti mengembalikan file bukti bayar secara inline dan tidak publik.
5. PATCH /admin/pesanan/:id/status mengubah status dengan body status perlu_dicek, paid, atau cancelled, dan catatan opsional.
6. GET /admin/jenis-tiket mengembalikan daftar tiket lengkap dengan kuota dan terpakai.
7. PATCH /admin/jenis-tiket/:id mengubah nama, deskripsi, harga, kuota, dan status aktif.
8. GET /admin/acara mengembalikan data acara untuk admin.
9. PATCH /admin/acara mengubah pengaturan acara.
10. POST /admin/acara/qris mengunggah gambar QRIS JPG atau PNG maksimal 2 MB dengan field file.
11. GET /admin/futsal mengembalikan daftar tim futsal aktif beserta anggota dan status QR.
12. POST /admin/futsal/:timId/anggota/:anggotaId/ganti mengganti pemain dengan body nama, nim, dan prodi.
13. GET /admin/offline-paid mengembalikan daftar pesanan paid beserta kode QR untuk cadangan offline.

## Scan dan kehadiran

Endpoint ini bisa diakses admin maupun petugas.

1. POST /scan memakai body kodeQr dan sesi, lalu memvalidasi kecocokan sesi dan sekali pakai secara atomik.
2. GET /scan/summary mengembalikan ringkasan kehadiran dengan query sesi opsional.
3. GET /scan/recent mengembalikan scan terbaru dengan query limit maksimal 50.

Nilai sesi yang valid adalah seminar, malam_puncak, dan futsal.

## Kode error umum

1. VALIDATION_ERROR dengan status 400 untuk input tidak valid atau CAPTCHA salah.
2. UNAUTHORIZED dengan status 401 untuk belum login atau sesi tidak valid.
3. FORBIDDEN dengan status 403 untuk role yang tidak diizinkan.
4. NOT_FOUND dengan status 404 untuk data, QR, atau link yang tidak ditemukan.
5. CONFLICT dengan status 409 untuk kuota penuh, batas pending, QR sudah dipakai, salah sesi, dan sejenisnya.
6. RATE_LIMITED dengan status 429 untuk terlalu banyak request.
