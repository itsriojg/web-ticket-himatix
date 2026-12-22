import type { Request, Response } from 'express';
import { getValidated } from '../../middleware/validate';
import { ValidationError } from '../../utils/errors';
import { sendCreated, sendOk } from '../../utils/http';
import * as pesananService from './pesanan.service';
import type { CreatePesananInput, LookupPesananInput } from './pesanan.schema';

function orderToken(req: Request): string | undefined {
  return req.get('x-order-token')?.trim() || undefined;
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = getValidated<CreatePesananInput>(req, 'body');
  const result = await pesananService.createOrder(input);
  sendCreated(res, result);
}

export async function detailByKode(req: Request, res: Response): Promise<void> {
  const params = getValidated<{ kode: string }>(req, 'params');
  const detail = await pesananService.getOrderByKodeWithToken(params.kode, orderToken(req));
  sendOk(res, detail);
}

export async function uploadBukti(req: Request, res: Response): Promise<void> {
  const params = getValidated<{ kode: string }>(req, 'params');
  const file = req.file;
  if (!file) {
    throw new ValidationError('Pilih file bukti bayar terlebih dahulu.', [
      { field: 'file', message: 'File bukti bayar wajib dipilih.' },
    ]);
  }
  const detail = await pesananService.uploadBuktiBayar(params.kode, orderToken(req), file.buffer);
  sendOk(res, detail);
}

export async function detailByLinkToken(req: Request, res: Response): Promise<void> {
  const params = getValidated<{ linkToken: string }>(req, 'params');
  sendOk(res, await pesananService.getOrderByLinkToken(params.linkToken));
}

export async function lookup(req: Request, res: Response): Promise<void> {
  const input = getValidated<LookupPesananInput>(req, 'body');
  sendOk(res, await pesananService.lookupOrder(input));
}
