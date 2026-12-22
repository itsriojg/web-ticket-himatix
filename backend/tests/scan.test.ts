import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import {
  createPaidOrder,
  loginAdmin,
  PETUGAS_EMAIL,
  resetData,
  TIM_C,
} from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetData();
});

describe('tiket terusan', () => {
  it('menerbitkan dua QR sesi berbeda; masing-masing hanya valid di sesinya sendiri', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin, {
      items: [{ jenisTiketId: TIM_C, qty: 1 }],
    });
    const tickets = (paid.detail as { tickets: Array<{ sesi: string; kodeQr: string }> }).tickets;
    expect(tickets).toHaveLength(2);
    const seminar = tickets.find((ticket) => ticket.sesi === 'seminar')!;
    const malam = tickets.find((ticket) => ticket.sesi === 'malam_puncak')!;
    expect(seminar.kodeQr).not.toBe(malam.kodeQr);

    const wrongSession = await admin.post('/api/v1/scan').send({
      kodeQr: seminar.kodeQr,
      sesi: 'malam_puncak',
    });
    expect(wrongSession.status).toBe(409);
    expect(wrongSession.body.error.message).toMatch(/Seminar Nasional/);

    const wrongFutsal = await admin.post('/api/v1/scan').send({
      kodeQr: seminar.kodeQr,
      sesi: 'futsal',
    });
    expect(wrongFutsal.status).toBe(409);

    const seminarScan = await admin.post('/api/v1/scan').send({
      kodeQr: seminar.kodeQr,
      sesi: 'seminar',
    });
    expect(seminarScan.status).toBe(200);
    expect(seminarScan.body.data.sesi).toBe('seminar');
    expect(seminarScan.body.data.nama).toBe('Pembeli Test');

    const malamScan = await admin.post('/api/v1/scan').send({
      kodeQr: malam.kodeQr,
      sesi: 'malam_puncak',
    });
    expect(malamScan.status).toBe(200);

    const reuseSeminar = await admin.post('/api/v1/scan').send({
      kodeQr: seminar.kodeQr,
      sesi: 'seminar',
    });
    expect(reuseSeminar.status).toBe(409);

    const publicDetail = await request(app).get(`/api/v1/tiket-saya/${paid.linkToken}`);
    const publicTickets = publicDetail.body.data.tickets as Array<{ sesi: string; status: string; scannedAt: string | null }>;
    expect(publicTickets.every((ticket) => ticket.status === 'used')).toBe(true);
    expect(publicTickets.every((ticket) => ticket.scannedAt)).toBe(true);
  });

  it('pesanan dengan qty 2 terusan menghasilkan 4 QR', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin, {
      items: [{ jenisTiketId: TIM_C, qty: 2 }],
    });
    const tickets = (paid.detail as { tickets: Array<{ sesi: string }> }).tickets;
    expect(tickets).toHaveLength(4);
    expect(tickets.filter((ticket) => ticket.sesi === 'seminar')).toHaveLength(2);
    expect(tickets.filter((ticket) => ticket.sesi === 'malam_puncak')).toHaveLength(2);
  });
});

describe('scan QR atomik dan hak akses', () => {
  it('pemindaian paralel QR yang sama hanya berhasil satu kali', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin);
    const qr = (paid.detail as { tickets: Array<{ kodeQr: string }> }).tickets[0]!.kodeQr;

    const requests = Array.from({ length: 6 }, () =>
      admin.post('/api/v1/scan').send({ kodeQr: qr, sesi: 'seminar' }),
    );
    const responses = await Promise.all(requests);
    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(5);

    const summary = await admin.get('/api/v1/scan/summary').query({ sesi: 'seminar' });
    expect(summary.status).toBe(200);
    expect(summary.body.data.hadir).toBe(1);

    const recent = await admin.get('/api/v1/scan/recent').query({ limit: 5 });
    expect(recent.status).toBe(200);
    expect(recent.body.data).toHaveLength(1);
    expect(recent.body.data[0].scannedByNama).toBe('Admin Litbang');
  });

  it('petugas dapat melakukan scan dan melihat ringkasan, tetapi tidak bisa mengelola pesanan', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin);
    const qr = (paid.detail as { tickets: Array<{ kodeQr: string }> }).tickets[0]!.kodeQr;

    const petugas = await loginAdmin(app, PETUGAS_EMAIL);
    const scan = await petugas.post('/api/v1/scan').send({ kodeQr: qr, sesi: 'seminar' });
    expect(scan.status).toBe(200);

    const forbidden = await petugas.patch(`/api/v1/admin/pesanan/${paid.id}/status`).send({ status: 'cancelled' });
    expect(forbidden.status).toBe(403);

    const summary = await petugas.get('/api/v1/scan/summary');
    expect(summary.status).toBe(200);
    expect(summary.body.data.hadir).toBeGreaterThanOrEqual(1);
  });

  it('QR tidak dikenal ditolak dan validasi sesi scan wajib benar', async () => {
    const admin = await loginAdmin(app);
    const unknown = await admin.post('/api/v1/scan').send({
      kodeQr: 'kode-qr-tidak-ada-di-database',
      sesi: 'seminar',
    });
    expect(unknown.status).toBe(404);

    const invalidSesi = await admin.post('/api/v1/scan').send({
      kodeQr: 'kode-qr-tidak-ada-di-database',
      sesi: 'sesi_ngawur',
    });
    expect(invalidSesi.status).toBe(400);

    const unauth = await request(app).post('/api/v1/scan').send({
      kodeQr: 'kode-qr-tidak-ada-di-database',
      sesi: 'seminar',
    });
    expect(unauth.status).toBe(401);
  });

  it('membatalkan pesanan paid membuat semua QR void dan tidak bisa di-scan', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin);
    const qr = (paid.detail as { tickets: Array<{ kodeQr: string }> }).tickets[0]!.kodeQr;

    const cancelled = await admin.patch(`/api/v1/admin/pesanan/${paid.id}/status`).send({ status: 'cancelled' });
    expect(cancelled.status).toBe(200);
    expect((cancelled.body.data.tickets as Array<{ status: string }>).every((ticket) => ticket.status === 'void')).toBe(true);

    const scan = await admin.post('/api/v1/scan').send({ kodeQr: qr, sesi: 'seminar' });
    expect(scan.status).toBe(409);
  });
});
