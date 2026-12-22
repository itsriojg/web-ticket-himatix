import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { captchaLimiter } from '../../middleware/rateLimit';
import { sendOk } from '../../utils/http';
import * as captchaService from './captcha.service';

export const captchaRouter = Router();

captchaRouter.get(
  '/',
  captchaLimiter,
  asyncHandler(async (_req, res) => {
    const captcha = await captchaService.getPublicCaptcha();
    res.setHeader('Cache-Control', 'no-store');
    sendOk(res, captcha);
  }),
);
