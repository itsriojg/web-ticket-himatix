import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { authenticateAdmin } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { scanLimiter } from '../../middleware/rateLimit';
import { scanRecentQuerySchema, scanSchema, scanSummaryQuerySchema } from './scan.schema';
import * as controller from './scan.controller';

export const scanRouter = Router();

scanRouter.use(authenticateAdmin);

scanRouter.post('/', scanLimiter, validate(scanSchema, 'body'), asyncHandler(controller.scan));
scanRouter.get(
  '/summary',
  validate(scanSummaryQuerySchema, 'query'),
  asyncHandler(controller.summary),
);
scanRouter.get(
  '/recent',
  validate(scanRecentQuerySchema, 'query'),
  asyncHandler(controller.recent),
);
