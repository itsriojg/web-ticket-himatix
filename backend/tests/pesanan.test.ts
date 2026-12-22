import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { db } from '../src/database/knex';
import { createApp } from '../src/app';
import {
  createOrder,
  createPaidOrder,
  loginAdmin,
  makeFutsalPayload,
  MINIMAL_PNG,
  resetData,
  solveCaptcha,
  TIM_A,
  TIM_B,
  TIM_C,
  TIM_D,
} from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetData();
});

describe('pembuatan pesanan', () => {
  it('membuat pesanan tanpa akun, nominal + kode unik 100-999, link unik, dan status pending', async () => {
    const response = await createOrder(app, {
      nama: 'Siti Aminah',
      nim: 'NIM001',
      items: [{ jenisTiketId: TIM_A, qty: 2 }],
    });
    expect(response.status).toBe(201);
    const order = response.body.data;
    expect(order.status).toBe('pending');
    expect(order.nominal).toBe(100000);
    expect(order.kodeUnik).toBeGreaterThanOrEqual(100);
    expect(order.kodeUnik).toBeLessThanOrEqual(999);
    expect(order.totalNominal).toBe(order.nominal + order.kodeUnik);
    expect(order.kodePesanan).toMatch(/^EXP-[A-Z0-9]{6}$/);
    expect(order.linkToken.length).toBeGreaterThanOrEqual(32);
    expect(order.link).toBe(`/tiket-saya?token=${order.linkToken}`);
    expect(order.tickets).toEqual([]);
    expect(order.hasBukti).toBe(false);
  });

  it('kode unik berbeda untuk pesanan aktif dengan nominal sama', async () => {
    const totals = new Set<number>();
    for (let index = 0; index < 5; index += 1) {
      const response = await createOrder(app, { items: [{ jenisTiketId: TIM_A, qty: 1 }] });
      expect(response.status).toBe(201);
      totals.add(response.body.data.totalNominal);
    }
    expect(totals.size).toBe(5);
  });

  it('maksimal 3 pesanan pending untuk NIM yang sama', async () => {
    for (let index = 0; index < 3; index += 1) {
      const response = await createOrder(app, { nim: 'NIM-BATAS' });
      expect(response.status).toBe(201);
    }
    const fourth = await createOrder(app, { nim: 'nim-batas' });
    expect(fourth.status).toBe(409);
    expect(fourth.body.error.message).toMatch(/maksimal 3/i);
  });

  it('menolak CAPTCHA salah dan CAPTCHA sekali pakai', async () => {
    const captcha = await solveCaptcha();
    const wrong = await request(app).post('/api/v1/pesanan').send({
      captchaId: captcha.captchaId,
      captchaAnswer: 'ZZZZZ',
      nama: 'Budi',
      nim: 'NIM-CAPTCHA',
      prodi: 'Informatika',
      items: [{ jenisTiketId: TIM_A, qty: 1 }],
    });
    expect(wrong.status).toBe(400);

    const reuse = await request(app).post('/api/v1/pesanan').send({
      captchaId: captcha.captchaId,
      captchaAnswer: captcha.captchaAnswer,
      nama: 'Budi',
      nim: 'NIM-CAPTCHA',
      prodi: 'Informatika',
      items: [{ jenisTiketId: TIM_A, qty: 1 }],
    });
    expect(reuse.status).toBe(400);
  });

  it('CAPTCHA publik berbentuk SVG dan id unik', async () => {
    const first = await request(app).get('/api/v1/captcha');
    const second = await request(app).get('/api/v1/captcha');
    expect(first.status).toBe(200);
    expect(first.body.data.svg).toContain('<svg');
    expect(first.body.data.captchaId).not.toBe(second.body.data.captchaId);
    expect(first.body.data.answer).toBeUndefined();
  });

  it('validasi backend: field wajib, qty, tiket tidak dikenal, futsal wajib 5 anggota', async () => {
    const captcha = await solveCaptcha();
    const invalidBase = await request(app).post('/api/v1/pesanan').send({
      captchaId: captcha.captchaId,
      captchaAnswer: captcha.captchaAnswer,
      nama: 'A',
      nim: '',
      prodi: '',
      items: [],
    });
    expect(invalidBase.status).toBe(400);
    expect(invalidBase.body.error.details.length).toBeGreaterThan(0);

    const wrongFutsal = await createOrder(app, {
      items: [{ jenisTiketId: TIM_D, qty: 1 }],
      futsal: {
        namaTim: 'Tim Kurang',
        anggota: Array.from({ length: 4 }, (_, index) => ({
          nama: `Pemain ${index}`,
          nim: `KURANG-${index}`,
          prodi: 'Informatika',
        })),
      },
    });
    expect(wrongFutsal.status).toBe(400);

    const missingFutsal = await createOrder(app, {
      items: [{ jenisTiketId: TIM_D, qty: 1 }],
    });
    expect(missingFutsal.status).toBe(400);

    const mixed = await createOrder(app, {
      items: [
        { jenisTiketId: TIM_D, qty: 1 },
        { jenisTiketId: TIM_A, qty: 1 },
      ],
      futsal: makeFutsalPayload('Tim Campur').futsal,
    });
    expect(mixed.status).toBe(400);

    const futsalQty2 = await createOrder(app, {
      items: [{ jenisTiketId: TIM_D, qty: 2 }],
      futsal: makeFutsalPayload('Tim Dua').futsal,
    });
    expect(futsalQty2.status).toBe(400);
  });

  it('menolak tiket tidak aktif atau penjualan ditutup', async () => {
    await db('jenis_tiket').where({ id: TIM_A }).update({ aktif: false });
    const inactive = await createOrder(app, { items: [{ jenisTiketId: TIM_A, qty: 1 }] });
    expect(inactive.status).toBe(400);

    await db('jenis_tiket').where({ id: TIM_A }).update({ aktif: true });
    await db('acara').update({ aktif: false });
    const closed = await createOrder(app, { items: [{ jenisTiketId: TIM_A, qty: 1 }] });
    expect(closed.status).toBe(400);
  });
});

describe('upload bukti bayar', () => {
  it('hanya menerima JPG/PNG valid dan butuh token pesanan', async () => {
    const created = await createOrder(app);
    const order = created.body.data;
    const url = `/api/v1/pesanan/${order.kodePesanan}/bukti`;

    const noToken = await request(app)
      .post(url)
      .attach('file', MINIMAL_PNG, { filename: 'bukti.png', contentType: 'image/png' });
    expect(noToken.status).toBe(404);

    const wrongMime = await request(app)
      .post(url)
      .set('X-Order-Token', order.linkToken)
      .attach('file', Buffer.from('hello'), { filename: 'bukti.txt', contentType: 'text/plain' });
    expect(wrongMime.status).toBe(400);

    const fakePng = await request(app)
      .post(url)
      .set('X-Order-Token', order.linkToken)
      .attach('file', Buffer.from('bukan gambar sama sekali'), {
        filename: 'palsu.png',
        contentType: 'image/png',
      });
    expect(fakePng.status).toBe(400);

    const valid = await request(app)
      .post(url)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'bukti.png', contentType: 'image/png' });
    expect(valid.status).toBe(200);
    expect(valid.body.data.hasBukti).toBe(true);
    expect(valid.body.data.buktiUploadedAt).toBeTruthy();
    expect(valid.body.data.status).toBe('pending');
  });

  it('mengganti bukti lama saat upload ulang dan menolak upload setelah dibatalkan', async () => {
    const admin = await loginAdmin(app);
    const created = await createOrder(app);
    const order = created.body.data;
    const url = `/api/v1/pesanan/${order.kodePesanan}/bukti`;

    const first = await request(app)
      .post(url)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'a.png', contentType: 'image/png' });
    expect(first.status).toBe(200);
    const firstRow = await db('pesanan').where({ kode_pesanan: order.kodePesanan }).first();
    const second = await request(app)
      .post(url)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'b.png', contentType: 'image/png' });
    expect(second.status).toBe(200);
    const secondRow = await db('pesanan').where({ kode_pesanan: order.kodePesanan }).first();
    expect(secondRow.bukti_bayar).not.toBe(firstRow.bukti_bayar);

    const list = await admin.get('/api/v1/admin/pesanan').query({ q: order.kodePesanan });
    const id = list.body.data[0].id as string;
    await admin.patch(`/api/v1/admin/pesanan/${id}/status`).send({ status: 'cancelled' });
    const afterCancel = await request(app)
      .post(url)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'c.png', contentType: 'image/png' });
    expect(afterCancel.status).toBe(409);
  });
});

describe('Tiket Saya dan verifikasi admin', () => {
  it('bisa dibuka lewat link unik atau kode pesanan + NIM; token salah ditolak', async () => {
    const created = await createOrder(app, { nama: 'Rina', nim: 'nim-rina' });
    const order = created.body.data;

    const byLink = await request(app).get(`/api/v1/tiket-saya/${order.linkToken}`);
    expect(byLink.status).toBe(200);
    expect(byLink.body.data.kodePesanan).toBe(order.kodePesanan);

    const byLookup = await request(app)
      .post('/api/v1/tiket-saya/lookup')
      .send({ kodePesanan: order.kodePesanan.toLowerCase(), nim: 'NIM-RINA' });
    expect(byLookup.status).toBe(200);
    expect(byLookup.body.data.nama).toBe('Rina');

    const wrongNim = await request(app)
      .post('/api/v1/tiket-saya/lookup')
      .send({ kodePesanan: order.kodePesanan, nim: 'NIM-SALAH' });
    expect(wrongNim.status).toBe(404);

    const byKodeWrongToken = await request(app)
      .get(`/api/v1/pesanan/${order.kodePesanan}`)
      .set('X-Order-Token', 'token-palsu-panjang-sekali-123456');
    expect(byKodeWrongToken.status).toBe(404);

    const badLink = await request(app).get('/api/v1/tiket-saya/token-tidak-ada-123456789');
    expect(badLink.status).toBe(404);
  });

  it('tiket QR belum muncul sebelum paid dan muncul setelah admin verifikasi', async () => {
    const admin = await loginAdmin(app);
    const created = await createOrder(app, {
      nama: 'Dewi',
      nim: 'NIM-DEWI',
      items: [{ jenisTiketId: TIM_A, qty: 1 }],
    });
    const order = created.body.data;
    const upload = await request(app)
      .post(`/api/v1/pesanan/${order.kodePesanan}/bukti`)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'bukti.png', contentType: 'image/png' });
    expect(upload.status).toBe(200);
    expect(upload.body.data.tickets).toEqual([]);

    const list = await admin.get('/api/v1/admin/pesanan').query({ q: order.kodePesanan });
    const item = list.body.data[0];
    expect(item.hasBukti).toBe(true);
    const id = item.id as string;

    const paid = await admin.patch(`/api/v1/admin/pesanan/${id}/status`).send({ status: 'paid' });
    expect(paid.status).toBe(200);
    expect(paid.body.data.status).toBe('paid');
    expect(paid.body.data.tickets).toHaveLength(1);
    expect(paid.body.data.tickets[0].sesi).toBe('seminar');
    expect(paid.body.data.riwayat.some((log: { adminNama: string }) => log.adminNama === 'Admin Litbang')).toBe(true);

    const publicDetail = await request(app).get(`/api/v1/tiket-saya/${order.linkToken}`);
    expect(publicDetail.body.data.tickets).toHaveLength(1);
    expect(publicDetail.body.data.tickets[0].kodeQr).toBeTruthy();
    expect(publicDetail.body.data.paidAt).toBeTruthy();

    const bukti = await admin.get(`/api/v1/admin/pesanan/${id}/bukti`);
    expect(bukti.status).toBe(200);
    expect(bukti.headers['content-type']).toContain('image/png');
  });

  it('daftar pesanan admin default hanya menampilkan yang sudah upload bukti, bisa filter dan cari', async () => {
    const admin = await loginAdmin(app);
    const withoutProof = await createOrder(app, { nama: 'Tanpa Bukti', nim: 'NIM-TANPA' });
    const withProof = await createOrder(app, { nama: 'Dengan Bukti', nim: 'NIM-DENGAN' });
    const order = withProof.body.data;
    await request(app)
      .post(`/api/v1/pesanan/${order.kodePesanan}/bukti`)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'bukti.png', contentType: 'image/png' });

    const defaultList = await admin.get('/api/v1/admin/pesanan');
    expect(defaultList.status).toBe(200);
    const kodes = (defaultList.body.data as Array<{ kodePesanan: string }>).map((item) => item.kodePesanan);
    expect(kodes).toContain(order.kodePesanan);
    expect(kodes).not.toContain(withoutProof.body.data.kodePesanan);

    const allList = await admin.get('/api/v1/admin/pesanan').query({ semua: 'true' });
    const allKodes = (allList.body.data as Array<{ kodePesanan: string }>).map((item) => item.kodePesanan);
    expect(allKodes).toContain(order.kodePesanan);
    expect(allKodes).toContain(withoutProof.body.data.kodePesanan);

    const searchNim = await admin.get('/api/v1/admin/pesanan').query({ q: 'NIM-DENGAN' });
    expect(searchNim.body.data).toHaveLength(1);
    expect(searchNim.body.data[0].nama).toBe('Dengan Bukti');
  });

  it('tidak bisa paid tanpa bukti, dan perubahan status tercatat dengan identitas admin', async () => {
    const admin = await loginAdmin(app);
    const created = await createOrder(app);
    const order = created.body.data;
    const list = await admin.get('/api/v1/admin/pesanan').query({ semua: 'true' });
    const id = (list.body.data as Array<{ id: string; kodePesanan: string }>).find(
      (item) => item.kodePesanan === order.kodePesanan,
    )?.id as string;

    const paidNoProof = await admin
      .patch(`/api/v1/admin/pesanan/${id}/status`)
      .send({ status: 'paid' });
    expect(paidNoProof.status).toBe(400);

    const cancelled = await admin
      .patch(`/api/v1/admin/pesanan/${id}/status`)
      .send({ status: 'cancelled', catatan: 'Salah pilih tiket' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('cancelled');
    const lastLog = cancelled.body.data.riwayat.at(-1);
    expect(lastLog.keStatus).toBe('cancelled');
    expect(lastLog.adminNama).toBe('Admin Litbang');
    expect(lastLog.catatan).toBe('Salah pilih tiket');
  });

  it('daftar offline berisi kode QR pesanan paid saja', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin, {
      items: [{ jenisTiketId: TIM_C, qty: 1 }],
    });
    await createOrder(app, { items: [{ jenisTiketId: TIM_B, qty: 1 }] });

    const response = await admin.get('/api/v1/admin/offline-paid');
    expect(response.status).toBe(200);
    expect(response.body.data.orders).toHaveLength(1);
    expect(response.body.data.orders[0].kodePesanan).toBe(paid.kodePesanan);
    const sessions = response.body.data.orders[0].tickets.map((ticket: { sesi: string }) => ticket.sesi);
    expect(sessions).toEqual(['seminar', 'malam_puncak']);
    expect(response.body.data.orders[0].tickets.every((ticket: { kodeQr: string }) => ticket.kodeQr.length > 20)).toBe(true);
  });
});

describe('kedaluwarsa pesanan', () => {
  it('pesanan pending tanpa bukti kedaluwarsa otomatis dan melepas slot futsal', async () => {
    const admin = await loginAdmin(app);
    const futsal = await createOrder(app, makeFutsalPayload('Tim Expired'));
    expect(futsal.status).toBe(201);

    let overview = await admin.get('/api/v1/admin/overview');
    expect(overview.body.data.futsal.terpakai).toBe(1);

    await db('pesanan')
      .where({ kode_pesanan: futsal.body.data.kodePesanan })
      .update({ expired_at: new Date(Date.now() - 60_000) });

    // Pemicu lazy expiry lewat pembacaan Tiket Saya.
    const trigger = await request(app).get(`/api/v1/tiket-saya/${futsal.body.data.linkToken}`);
    expect(trigger.status).toBe(200);
    expect(trigger.body.data.status).toBe('expired');

    const row = await db('pesanan').where({ kode_pesanan: futsal.body.data.kodePesanan }).first();
    expect(row.status).toBe('expired');
    const logs = await db('pesanan_status_log').where({ pesanan_id: row.id, ke_status: 'expired' });
    expect(logs.length).toBe(1);

    overview = await admin.get('/api/v1/admin/overview');
    expect(overview.body.data.futsal.terpakai).toBe(0);

    const newFutsal = await createOrder(app, makeFutsalPayload('Tim Baru'));
    expect(newFutsal.status).toBe(201);
  });

  it('pesanan yang sudah punya bukti tidak pernah kedaluwarsa', async () => {
    const admin = await loginAdmin(app);
    const created = await createOrder(app);
    const order = created.body.data;
    await request(app)
      .post(`/api/v1/pesanan/${order.kodePesanan}/bukti`)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'bukti.png', contentType: 'image/png' });

    await db('pesanan')
      .where({ kode_pesanan: order.kodePesanan })
      .update({ expired_at: new Date(Date.now() - 60 * 60 * 1000) });

    const lookup = await request(app)
      .post('/api/v1/tiket-saya/lookup')
      .send({ kodePesanan: order.kodePesanan, nim: order.nim });
    expect(lookup.status).toBe(200);
    expect(lookup.body.data.status).toBe('pending');

    const list = await admin.get('/api/v1/admin/pesanan').query({ q: order.kodePesanan });
    const id = list.body.data[0].id as string;
    const paid = await admin.patch(`/api/v1/admin/pesanan/${id}/status`).send({ status: 'paid' });
    expect(paid.status).toBe(200);
  });

  it('pesanan expired tidak dapat diunggah bukti', async () => {
    const created = await createOrder(app);
    const order = created.body.data;
    await db('pesanan')
      .where({ kode_pesanan: order.kodePesanan })
      .update({ expired_at: new Date(Date.now() - 60_000) });

    const upload = await request(app)
      .post(`/api/v1/pesanan/${order.kodePesanan}/bukti`)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'bukti.png', contentType: 'image/png' });
    expect(upload.status).toBe(409);
  });
});
