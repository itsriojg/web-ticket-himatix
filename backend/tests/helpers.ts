import type { Express } from 'express';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { db } from '../src/database/knex';
import { createCaptcha } from '../src/modules/captcha/captcha.service';

export const DEMO_PASSWORD = 'Password123!';
export const ADMIN_EMAIL = 'admin@himatix.dev';
export const PETUGAS_EMAIL = 'petugas@himatix.dev';

export const TIM_A = '00000000-0000-4000-e000-000000000001';
export const TIM_B = '00000000-0000-4000-e000-000000000002';
export const TIM_C = '00000000-0000-4000-e000-000000000003';
export const TIM_D = '00000000-0000-4000-e000-000000000004';

export const MINIMAL_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

export async function resetData(): Promise<void> {
  await db('tiket').delete();
  await db('anggota_tim').delete();
  await db('tim_futsal').delete();
  await db('pesanan_status_log').delete();
  await db('rincian_pesanan').delete();
  await db('pesanan').delete();
  await db('captcha').delete();
  await db('acara').update({
    aktif: true,
    penjualan_buka_at: null,
    penjualan_tutup_at: null,
    expiry_hours: 24,
    qris_image_path: null,
  });
  await db('jenis_tiket').where({ kode: 'futsal' }).update({ kuota: 8, harga: 120000, aktif: true });
  await db('jenis_tiket').where({ kode: 'seminar' }).update({ harga: 50000, aktif: true });
}

export async function solveCaptcha(): Promise<{ captchaId: string; captchaAnswer: string }> {
  const created = await createCaptcha();
  return { captchaId: created.captchaId, captchaAnswer: created.answer };
}

export async function loginAdmin(
  app: Express,
  email: string = ADMIN_EMAIL,
  agent: TestAgent = request.agent(app),
): Promise<TestAgent> {
  const response = await agent
    .post('/api/v1/admin/auth/login')
    .send({ email, password: DEMO_PASSWORD });
  if (response.status !== 200) {
    throw new Error(`Login admin gagal: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return agent;
}

export interface CreateOrderOptions {
  nim?: string;
  nama?: string;
  prodi?: string;
  items?: Array<{ jenisTiketId: string; qty: number }>;
  futsal?: {
    namaTim: string;
    anggota: Array<{ nama: string; nim: string; prodi: string }>;
  };
}

let sequence = 0;

function nextNim(prefix = 'NIM'): string {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}`;
}

export async function createOrder(
  app: Express,
  options: CreateOrderOptions = {},
): Promise<request.Response> {
  const captcha = await solveCaptcha();
  return request(app)
    .post('/api/v1/pesanan')
    .send({
      ...captcha,
      nama: options.nama ?? 'Pembeli Test',
      nim: options.nim ?? nextNim(),
      prodi: options.prodi ?? 'Informatika',
      asalKampus: 'UNTARA',
      items: options.items ?? [{ jenisTiketId: TIM_A, qty: 1 }],
      ...(options.futsal ? { futsal: options.futsal } : {}),
    });
}

export function makeFutsalPayload(namaTim = 'Tim Garuda', nimPrefix = 'FUT'): CreateOrderOptions {
  const base = nextNim(nimPrefix);
  return {
    items: [{ jenisTiketId: TIM_D, qty: 1 }],
    futsal: {
      namaTim,
      anggota: Array.from({ length: 5 }, (_, index) => ({
        nama: `Pemain ${index + 1}`,
        nim: `${base}-${index + 1}`,
        prodi: 'Informatika',
      })),
    },
  };
}

export async function createPaidOrder(
  app: Express,
  adminAgent: TestAgent,
  options: CreateOrderOptions = {},
): Promise<{ kodePesanan: string; linkToken: string; id: string; detail: Record<string, unknown> }> {
  const response = await createOrder(app, options);
  if (response.status !== 201) {
    throw new Error(`Order gagal: ${response.status} ${JSON.stringify(response.body)}`);
  }
  const order = response.body.data as {
    kodePesanan: string;
    linkToken: string;
  };

  const upload = await request(app)
    .post(`/api/v1/pesanan/${order.kodePesanan}/bukti`)
    .set('X-Order-Token', order.linkToken)
    .attach('file', MINIMAL_PNG, { filename: 'bukti.png', contentType: 'image/png' });
  if (upload.status !== 200) {
    throw new Error(`Upload gagal: ${upload.status} ${JSON.stringify(upload.body)}`);
  }

  const list = await adminAgent.get('/api/v1/admin/pesanan').query({ q: order.kodePesanan });
  const item = (list.body.data as Array<{ id: string }>)[0];
  if (!item) {
    throw new Error('Order tidak muncul di daftar admin');
  }

  const status = await adminAgent
    .patch(`/api/v1/admin/pesanan/${item.id}/status`)
    .send({ status: 'paid' });
  if (status.status !== 200) {
    throw new Error(`Verifikasi gagal: ${status.status} ${JSON.stringify(status.body)}`);
  }

  return {
    kodePesanan: order.kodePesanan,
    linkToken: order.linkToken,
    id: item.id,
    detail: status.body.data as Record<string, unknown>,
  };
}

export function extractSessionCookie(response: request.Response): string {
  const cookies = response.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = cookies?.find((value) => value.startsWith('exporia_admin_session='));
  if (!cookie) {
    throw new Error('Cookie sesi admin tidak ditemukan');
  }
  return cookie.split(';')[0] as string;
}
