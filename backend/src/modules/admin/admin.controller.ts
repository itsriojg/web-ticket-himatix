import type { Request, Response } from 'express';
import { getValidated } from '../../middleware/validate';
import { sendOk } from '../../utils/http';
import * as pesananService from '../pesanan/pesanan.service';
import type {
  AdminListPesananQuery,
  AdminUpdateStatusInput,
} from '../pesanan/pesanan.schema';
import * as futsalService from '../futsal/futsal.service';
import type { GantiPemainInput } from '../futsal/futsal.schema';

export async function overview(_req: Request, res: Response): Promise<void> {
  sendOk(res, await pesananService.getAdminOverview());
}

export async function listOrders(req: Request, res: Response): Promise<void> {
  const query = getValidated<AdminListPesananQuery>(req, 'query');
  const result = await pesananService.listAdminOrders(query);
  sendOk(res, result.items, result.meta);
}

export async function orderDetail(req: Request, res: Response): Promise<void> {
  sendOk(res, await pesananService.getAdminOrderDetail(String(req.params.id)));
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const input = getValidated<AdminUpdateStatusInput>(req, 'body');
  const detail = await pesananService.updateOrderStatus(
    String(req.params.id),
    input,
    req.admin!,
  );
  sendOk(res, detail);
}

export async function buktiBayar(req: Request, res: Response): Promise<void> {
  const file = await pesananService.getBuktiFile(String(req.params.id));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
  res.sendFile(file.filePath);
}

export async function listFutsal(_req: Request, res: Response): Promise<void> {
  sendOk(res, await futsalService.listFutsalTeams());
}

export async function gantiPemain(req: Request, res: Response): Promise<void> {
  const params = getValidated<{ timId: string; anggotaId: string }>(req, 'params');
  const input = getValidated<GantiPemainInput>(req, 'body');
  sendOk(res, await futsalService.replaceFutsalMember(params.timId, params.anggotaId, input));
}

export async function offlinePaid(_req: Request, res: Response): Promise<void> {
  sendOk(res, await pesananService.listOfflinePaidCodes());
}
