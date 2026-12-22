import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { publicReadLimiter } from '../../middleware/rateLimit';
import * as controller from './acara.controller';

export const acaraRouter = Router();
export const jenisTiketRouter = Router();

acaraRouter.get('/', publicReadLimiter, asyncHandler(controller.getAcara));
acaraRouter.get('/qris-image', asyncHandler(controller.getQrisImage));

jenisTiketRouter.get('/', publicReadLimiter, asyncHandler(controller.getJenisTiket));

