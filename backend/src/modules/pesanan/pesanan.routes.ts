import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { validate } from '../../middleware/validate';
import { uploadBuktiMiddleware } from '../../middleware/upload';
import {
  lookupLimiter,
  orderWriteLimiter,
  publicReadLimiter,
  uploadLimiter,
} from '../../middleware/rateLimit';
import {
  createPesananSchema,
  kodePesananParamsSchema,
  linkTokenParamsSchema,
  lookupPesananSchema,
} from './pesanan.schema';
import * as controller from './pesanan.controller';

export const pesananRouter = Router();
export const tiketSayaRouter = Router();

pesananRouter.post(
  '/',
  orderWriteLimiter,
  validate(createPesananSchema, 'body'),
  asyncHandler(controller.create),
);
pesananRouter.get(
  '/:kode',
  publicReadLimiter,
  validate(kodePesananParamsSchema, 'params'),
  asyncHandler(controller.detailByKode),
);
pesananRouter.post(
  '/:kode/bukti',
  uploadLimiter,
  validate(kodePesananParamsSchema, 'params'),
  uploadBuktiMiddleware,
  asyncHandler(controller.uploadBukti),
);

tiketSayaRouter.post(
  '/lookup',
  lookupLimiter,
  validate(lookupPesananSchema, 'body'),
  asyncHandler(controller.lookup),
);
tiketSayaRouter.get(
  '/:linkToken',
  publicReadLimiter,
  validate(linkTokenParamsSchema, 'params'),
  asyncHandler(controller.detailByLinkToken),
);
