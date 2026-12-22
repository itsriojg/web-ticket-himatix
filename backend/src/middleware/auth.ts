import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { db } from '../database/knex';
import { asyncHandler } from '../utils/asyncHandler';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import { verifyAdminToken } from '../utils/tokens';
import type { AdminRole } from '../types/auth';

export const ADMIN_SESSION_COOKIE = 'exporia_admin_session';

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[ADMIN_SESSION_COOKIE] as string | undefined;
  if (cookieToken) {
    return cookieToken;
  }
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme === 'Bearer' && token) {
    return token;
  }
  return null;
}

export const authenticateAdmin = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new UnauthorizedError('Sesi admin tidak ditemukan. Silakan masuk.');
  }

  const payload = verifyAdminToken(token);
  const row = await db('admin')
    .where({ id: payload.sub })
    .first<{
      id: string;
      nama: string;
      email: string;
      role: AdminRole;
      aktif: number | boolean;
    }>();

  if (!row || !row.aktif) {
    throw new UnauthorizedError('Akun admin tidak ditemukan atau sudah dinonaktifkan.');
  }

  req.admin = {
    id: row.id,
    nama: row.nama,
    email: row.email,
    role: row.role === 'petugas' ? 'petugas' : 'admin',
  };
  next();
});

export function authorizeAdmin(...roles: AdminRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.admin) {
      next(new UnauthorizedError('Sesi admin tidak ditemukan. Silakan masuk.'));
      return;
    }
    if (roles.length > 0 && !roles.includes(req.admin.role)) {
      next(new ForbiddenError('Anda tidak memiliki akses untuk tindakan ini.'));
      return;
    }
    next();
  };
}
