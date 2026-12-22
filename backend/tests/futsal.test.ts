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
  TIM_D,
} from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetData();
});

describe('lomba futsal', () => {
  it('10 permintaan paralel menghasilkan maksimal 8 tim terdaftar', async () => {
    const requests = Array.from({ length: 10 }, (_, index) =>
      createOrder(app, makeFutsalPayload(`Tim Paralel ${index + 1}`, `PAR-${index + 1}`)),
    );
    const responses = await Promise.all(requests);
    const created = responses.filter((response) => response.status === 201);
    const conflicts = responses.filter((response) => response.status === 409);
    expect(created).toHaveLength(8);
    expect(conflicts).toHaveLength(2);
    expect(conflicts.every((response) => /kuota/i.test(response.body.error.message))).toBe(true);

    const count = await db('tim_futsal').count('id as total').first<{ total: number }>();
    expect(Number(count?.total)).toBe(8);
    const members = await db('anggota_tim').count('id as total').first<{ total: number }>();
    expect(Number(members?.total)).toBe(40);
  });

  it('admin tidak bisa menurunkan kuota di bawah jumlah tim aktif', async () => {
    const admin = await loginAdmin(app);
    for (let index = 0; index < 3; index += 1) {
      const response = await createOrder(app, makeFutsalPayload(`Tim Kuota ${index + 1}`));
      expect(response.status).toBe(201);
    }
    const tooLow = await admin.patch(`/api/v1/admin/jenis-tiket/${TIM_D}`).send({ kuota: 2 });
    expect(tooLow.status).toBe(409);

    const ok = await admin.patch(`/api/v1/admin/jenis-tiket/${TIM_D}`).send({ kuota: 3 });
    expect(ok.status).toBe(200);
    expect(ok.body.data.terpakai).toBe(3);

    const full = await createOrder(app, makeFutsalPayload('Tim Keempat'));
    expect(full.status).toBe(409);
  });

  it('pesanan futsal paid menghasilkan 1 QR per pemain (5 QR) dan data tim tampil di Tiket Saya', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin, makeFutsalPayload('Tim Juara'));
    const detail = paid.detail as {
      tickets: Array<{ sesi: string; kodeQr: string; anggota: { nama: string } }>;
    };
    expect(detail.tickets).toHaveLength(5);
    expect(detail.tickets.every((ticket) => ticket.sesi === 'futsal')).toBe(true);
    const qrSet = new Set(detail.tickets.map((ticket) => ticket.kodeQr));
    expect(qrSet.size).toBe(5);

    const publicDetail = await request(app).get(`/api/v1/tiket-saya/${paid.linkToken}`);
    expect(publicDetail.body.data.futsal.namaTim).toBe('Tim Juara');
    expect(publicDetail.body.data.futsal.anggota).toHaveLength(5);
    expect(publicDetail.body.data.tickets).toHaveLength(5);
  });

  it('ganti pemain menonaktifkan anggota lama, membatalkan QR lama, dan menerbitkan QR baru', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin, makeFutsalPayload('Tim Ganti'));

    const teamsResponse = await admin.get('/api/v1/admin/futsal');
    expect(teamsResponse.status).toBe(200);
    const team = (teamsResponse.body.data as Array<Record<string, unknown>>).find(
      (item) => item.kodePesanan === paid.kodePesanan,
    ) as {
      id: string;
      anggota: Array<{ id: string; nama: string; nim: string; aktif: boolean; tiket: { status: string } }>;
    };
    const oldMember = team.anggota[0]!;
    expect(oldMember.aktif).toBe(true);
    expect(oldMember.tiket.status).toBe('active');

    const detailBefore = await admin.get(`/api/v1/admin/pesanan/${paid.id}`);
    const oldTicketQr = (detailBefore.body.data.tickets as Array<{ kodeQr: string; anggota: { nama: string } }>).find(
      (ticket) => ticket.anggota?.nama === oldMember.nama,
    );
    expect(oldTicketQr).toBeTruthy();

    const replaced = await admin
      .post(`/api/v1/admin/futsal/${team.id}/anggota/${oldMember.id}/ganti`)
      .send({ nama: 'Pemain Pengganti', nim: 'NIM-GANTI-01', prodi: 'Sistem Informasi' });
    expect(replaced.status).toBe(200);
    const updated = replaced.body.data as {
      anggota: Array<{ id: string; nama: string; aktif: boolean; tiket: { status: string } | null }>;
    };
    expect(updated.anggota).toHaveLength(6);
    const oldAfter = updated.anggota.find((member) => member.id === oldMember.id)!;
    expect(oldAfter.aktif).toBe(false);
    expect(oldAfter.tiket?.status).toBe('void');
    const newMember = updated.anggota.find((member) => member.nama === 'Pemain Pengganti')!;
    expect(newMember.aktif).toBe(true);
    expect(newMember.tiket?.status).toBe('active');

    const detailAfter = await admin.get(`/api/v1/admin/pesanan/${paid.id}`);
    const newTicketQr = (
      detailAfter.body.data.tickets as Array<{ kodeQr: string; anggota?: { nama: string } }>
    ).find((ticket) => ticket.anggota?.nama === 'Pemain Pengganti');
    expect(newTicketQr).toBeTruthy();
    expect(newTicketQr?.kodeQr).not.toBe(oldTicketQr?.kodeQr);

    const publicDetail = await request(app).get(`/api/v1/tiket-saya/${paid.linkToken}`);
    const publicNames = (publicDetail.body.data.tickets as Array<{ anggota: { nama: string } }>).map(
      (ticket) => ticket.anggota.nama,
    );
    expect(publicNames).toHaveLength(5);
    expect(publicNames).toContain('Pemain Pengganti');
    expect(publicNames).not.toContain(oldMember.nama);

    const oldScan = await admin.post('/api/v1/scan').send({
      kodeQr: oldTicketQr?.kodeQr,
      sesi: 'futsal',
    });
    expect(oldScan.status).toBe(409);

    const newScan = await admin.post('/api/v1/scan').send({
      kodeQr: newTicketQr?.kodeQr,
      sesi: 'futsal',
    });
    expect(newScan.status).toBe(200);
    expect(newScan.body.data.anggota.nama).toBe('Pemain Pengganti');
  });

  it('ganti pemain ditolak jika NIM sudah dipakai anggota aktif lain atau QR sudah dipakai', async () => {
    const admin = await loginAdmin(app);
    const paid = await createPaidOrder(app, admin, makeFutsalPayload('Tim Validasi'));
    const teams = await admin.get('/api/v1/admin/futsal');
    const team = (teams.body.data as Array<{ id: string; kodePesanan: string; anggota: Array<{ id: string; nama: string; nim: string }> }>).find(
      (item) => item.kodePesanan === paid.kodePesanan,
    )!;
    const duplicate = await admin
      .post(`/api/v1/admin/futsal/${team.id}/anggota/${team.anggota[0]!.id}/ganti`)
      .send({ nama: 'Duplikat', nim: team.anggota[1]!.nim, prodi: 'Informatika' });
    expect(duplicate.status).toBe(400);

    const detail = await admin.get(`/api/v1/admin/pesanan/${paid.id}`);
    const firstTicket = (
      detail.body.data.tickets as Array<{ kodeQr: string; anggota: { nama: string } }>
    )[0]!;
    const scan = await admin.post('/api/v1/scan').send({ kodeQr: firstTicket.kodeQr, sesi: 'futsal' });
    expect(scan.status).toBe(200);

    const usedMember = team.anggota.find((member) => member.nama === firstTicket.anggota.nama)!;
    const replaceUsed = await admin
      .post(`/api/v1/admin/futsal/${team.id}/anggota/${usedMember.id}/ganti`)
      .send({ nama: 'Tidak Boleh', nim: 'NIM-BARU-XYZ', prodi: 'Informatika' });
    expect(replaceUsed.status).toBe(409);
  });

  it('upload bukti tetap diterima untuk pesanan futsal dan admin bisa melihat bukti', async () => {
    const admin = await loginAdmin(app);
    const created = await createOrder(app, makeFutsalPayload('Tim Bukti'));
    const order = created.body.data;
    const upload = await request(app)
      .post(`/api/v1/pesanan/${order.kodePesanan}/bukti`)
      .set('X-Order-Token', order.linkToken)
      .attach('file', MINIMAL_PNG, { filename: 'futsal.png', contentType: 'image/png' });
    expect(upload.status).toBe(200);
    expect(upload.body.data.futsal.anggota).toHaveLength(5);
    const list = await admin.get('/api/v1/admin/pesanan').query({ q: 'Tim Bukti' });
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].namaTim).toBe('Tim Bukti');
  });
});
