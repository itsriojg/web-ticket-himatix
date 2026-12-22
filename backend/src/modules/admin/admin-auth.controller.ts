import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env';
import { getValidated } from '../../middleware/validate';
import { ADMIN_SESSION_COOKIE } from '../../middleware/auth';
import { sendNoContent, sendOk } from '../../utils/http';
import * as authService from './admin-auth.service';
import type { AdminLoginInput } from './admin-auth.schema';

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: env.adminCookieMaxAgeMs,
  };
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = getValidated<AdminLoginInput>(req, 'body');
  const { admin, token } = await authService.loginAdmin(input);
  res.cookie(ADMIN_SESSION_COOKIE, token, cookieOptions());
  sendOk(res, { admin });
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.clearCookie(ADMIN_SESSION_COOKIE, { path: '/', httpOnly: true, secure: env.isProduction, sameSite: 'lax' });
  sendNoContent(res);
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.admin) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Anda perlu masuk sebagai admin.' },
    });
    return;
  }
  sendOk(res, { admin: req.admin });
}
