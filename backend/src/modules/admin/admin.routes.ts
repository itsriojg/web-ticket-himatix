import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { authenticateAdmin, authorizeAdmin } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { uploadQrisMiddleware } from '../../middleware/upload';
import {
  adminPesananIdParamsSchema,
  adminListPesananQuerySchema,
  adminUpdateStatusSchema,
} from '../pesanan/pesanan.schema';
import {
  jenisTiketParamsSchema,
  updateAcaraSchema,
  updateJenisTiketSchema,
} from '../acara/acara.schema';
import * as acaraController from '../acara/acara.controller';
import {
  futsalParamsSchema,
  gantiPemainSchema,
} from '../futsal/futsal.schema';
import * as controller from './admin.controller';

export const adminRouter = Router();

// Admin management hanya untuk role admin; petugas scan hanya memakai endpoint /scan.
adminRouter.use(authenticateAdmin, authorizeAdmin('admin'));

adminRouter.get('/overview', asyncHandler(controller.overview));

adminRouter.get(
  '/pesanan',
  validate(adminListPesananQuerySchema, 'query'),
  asyncHandler(controller.listOrders),
);
adminRouter.get(
  '/pesanan/:id',
  validate(adminPesananIdParamsSchema, 'params'),
  asyncHandler(controller.orderDetail),
);
adminRouter.get(
  '/pesanan/:id/bukti',
  validate(adminPesananIdParamsSchema, 'params'),
  asyncHandler(controller.buktiBayar),
);
adminRouter.patch(
  '/pesanan/:id/status',
  validate(adminPesananIdParamsSchema, 'params'),
  validate(adminUpdateStatusSchema, 'body'),
  asyncHandler(controller.updateStatus),
);

adminRouter.get(
  '/jenis-tiket',
  asyncHandler(acaraController.adminListJenisTiket),
);
adminRouter.patch(
  '/jenis-tiket/:id',
  validate(jenisTiketParamsSchema, 'params'),
  validate(updateJenisTiketSchema, 'body'),
  asyncHandler(acaraController.adminUpdateJenisTiket),
);

adminRouter.get('/acara', asyncHandler(acaraController.adminGetAcara));
adminRouter.patch(
  '/acara',
  validate(updateAcaraSchema, 'body'),
  asyncHandler(acaraController.adminUpdateAcara),
);
adminRouter.post(
  '/acara/qris',
  uploadQrisMiddleware,
  asyncHandler(acaraController.adminUploadQris),
);

adminRouter.get('/futsal', asyncHandler(controller.listFutsal));
adminRouter.post(
  '/futsal/:timId/anggota/:anggotaId/ganti',
  validate(futsalParamsSchema, 'params'),
  validate(gantiPemainSchema, 'body'),
  asyncHandler(controller.gantiPemain),
);

adminRouter.get('/offline-paid', asyncHandler(controller.offlinePaid));
