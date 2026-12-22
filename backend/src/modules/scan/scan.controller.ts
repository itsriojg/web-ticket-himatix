import type { Request, Response } from 'express';
import { getValidated } from '../../middleware/validate';
import { sendOk } from '../../utils/http';
import * as scanService from './scan.service';
import type { ScanInput } from './scan.schema';

export async function scan(req: Request, res: Response): Promise<void> {
  const input = getValidated<ScanInput>(req, 'body');
  const admin = req.admin!;
  sendOk(res, await scanService.scanQr(input, admin));
}

export async function summary(req: Request, res: Response): Promise<void> {
  const query = getValidated<{ sesi?: string }>(req, 'query');
  sendOk(res, await scanService.getScanSummary(query.sesi));
}

export async function recent(req: Request, res: Response): Promise<void> {
  const query = getValidated<{ limit: number }>(req, 'query');
  sendOk(res, await scanService.getRecentScans(query.limit));
}
