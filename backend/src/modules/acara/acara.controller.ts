import type { Request, Response } from 'express';
import { getValidated } from '../../middleware/validate';
import { ValidationError } from '../../utils/errors';
import { sendOk } from '../../utils/http';
import * as acaraService from './acara.service';
import type { UpdateAcaraInput, UpdateJenisTiketInput } from './acara.schema';

export async function getAcara(_req: Request, res: Response): Promise<void> {
  sendOk(res, await acaraService.getPublicAcara());
}

export async function getJenisTiket(_req: Request, res: Response): Promise<void> {
  sendOk(res, await acaraService.getPublicJenisTiket());
}

export async function getQrisImage(_req: Request, res: Response): Promise<void> {
  const filePath = await acaraService.getQrisImagePath();
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(filePath);
}

export async function adminGetAcara(_req: Request, res: Response): Promise<void> {
  sendOk(res, await acaraService.getAdminAcara());
}

export async function adminUpdateAcara(req: Request, res: Response): Promise<void> {
  const input = getValidated<UpdateAcaraInput>(req);
  sendOk(res, await acaraService.updateAcara(input));
}

export async function adminUploadQris(req: Request, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    throw new ValidationError('Pilih file gambar QRIS terlebih dahulu.', [
      { field: 'file', message: 'File QRIS wajib dipilih.' },
    ]);
  }
  sendOk(res, await acaraService.saveQrisImage(file.buffer));
}

export async function adminListJenisTiket(_req: Request, res: Response): Promise<void> {
  sendOk(res, await acaraService.listAdminJenisTiket());
}

export async function adminUpdateJenisTiket(req: Request, res: Response): Promise<void> {
  const input = getValidated<UpdateJenisTiketInput>(req, 'body');
  sendOk(res, await acaraService.updateJenisTiket(String(req.params.id), input));
}
