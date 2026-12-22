import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { authenticateAdmin } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { adminLoginLimiter } from '../../middleware/rateLimit';
import { adminLoginSchema } from './admin-auth.schema';
import * as controller from './admin-auth.controller';

export const adminAuthRouter = Router();

adminAuthRouter.post(
  '/login',
  adminLoginLimiter,
  validate(adminLoginSchema, 'body'),
  asyncHandler(controller.login),
);
adminAuthRouter.post('/logout', asyncHandler(controller.logout));
adminAuthRouter.get('/me', authenticateAdmin, asyncHandler(controller.me));
