import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { resetData, loginAdmin, ADMIN_EMAIL, PETUGAS_EMAIL, MINIMAL_PNG, TIM_D } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetData();
});

describe('acara dan jenis tiket publik', () => {
  it('mengembalikan acara Exporia beserta 4 jenis tiket dan paket terusan', async () => {
    const response = await request(app).get('/api/v1/acara');
    expect(response.status).toBe(200);
    expect(response.body.data.nama).toBe('Exporia HIMATIF 2027');
    expect(response.body.data.penjualanStatus).toBe('aktif');
    const tickets = response.body.data.jenisTiket as Array<Record<string, unknown>>;
    expect(tickets.map((ticket) => ticket.kode)).toEqual(['seminar', 'malam_puncak', 'terusan', 'futsal']);
    const terusan = tickets.find((ticket) => ticket.kode === 'terusan') as {
      paketIsi: Array<{ sesi: string }>;
    };
    expect(terusan.paketIsi.map((item) => item.sesi)).toEqual(['seminar', 'malam_puncak']);
    const futsal = tickets.find((ticket) => ticket.kode === 'futsal') as { harga: number; aktif: boolean };
    expect(futsal.harga).toBe(120000);
    expect(futsal.aktif).toBe(true);

    const listResponse = await request(app).get('/api/v1/jenis-tiket');
    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data).toHaveLength(4);
  });

  it('menolak akses admin tanpa sesi dan menolak petugas ke endpoint manajemen', async () => {
    const unauth = await request(app).get('/api/v1/admin/pesanan');
    expect(unauth.status).toBe(401);

    const petugas = await loginAdmin(app, PETUGAS_EMAIL);
    const forbidden = await petugas.get('/api/v1/admin/pesanan');
    expect(forbidden.status).toBe(403);

    const scanSummary = await petugas.get('/api/v1/scan/summary');
    expect(scanSummary.status).toBe(200);
  });

  it('login menolak password salah dan mengeluarkan cookie httpOnly', async () => {
    const wrong = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: ADMIN_EMAIL, password: 'salah-password' });
    expect(wrong.status).toBe(401);

    const login = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: ADMIN_EMAIL, password: 'Password123!' });
    expect(login.status).toBe(200);
    expect(login.body.data.admin.role).toBe('admin');
    const cookies = login.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies.find((value) => value.startsWith('exporia_admin_session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
  });

  it('admin dapat mengubah harga, kuota, status aktif tiket dan menutup penjualan', async () => {
    const admin = await loginAdmin(app);

    const updateTicket = await admin
      .patch(`/api/v1/admin/jenis-tiket/${TIM_D}`)
      .send({ harga: 150000, kuota: 6, aktif: false });
    expect(updateTicket.status).toBe(200);
    expect(updateTicket.body.data.harga).toBe(150000);
    expect(updateTicket.body.data.kuota).toBe(6);
    expect(updateTicket.body.data.aktif).toBe(false);

    const orderClosedTicket = await request(app).get('/api/v1/acara');
    const futsal = (orderClosedTicket.body.data.jenisTiket as Array<Record<string, unknown>>).find(
      (ticket) => ticket.kode === 'futsal',
    );
    expect(futsal?.aktif).toBe(false);

    const closeAcara = await admin.patch('/api/v1/admin/acara').send({ aktif: false });
    expect(closeAcara.status).toBe(200);
    expect(closeAcara.body.data.penjualanStatus).toBe('ditutup');

    const custom = await admin.patch('/api/v1/admin/acara').send({
      expiryHours: 6,
      whatsappAdmin: '628111111111',
    });
    expect(custom.body.data.expiryHours).toBe(6);
    expect(custom.body.data.whatsappAdmin).toBe('628111111111');
  });

  it('admin dapat upload QRIS JPG/PNG valid dan publik bisa mengakses gambarnya', async () => {
    const admin = await loginAdmin(app);
    const upload = await admin
      .post('/api/v1/admin/acara/qris')
      .attach('file', MINIMAL_PNG, { filename: 'qris.png', contentType: 'image/png' });
    expect(upload.status).toBe(200);
    expect(upload.body.data.qrisImageUrl).toBe('/acara/qris-image');

    const image = await request(app).get('/api/v1/acara/qris-image');
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toContain('image/png');

    const invalid = await admin
      .post('/api/v1/admin/acara/qris')
      .attach('file', Buffer.from('bukan gambar'), { filename: 'qris.png', contentType: 'image/png' });
    expect(invalid.status).toBe(400);
  });
});
