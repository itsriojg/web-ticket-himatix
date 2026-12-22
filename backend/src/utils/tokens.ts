import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from './errors';

const ISSUER = 'himatix';
const AUDIENCE = 'exporia-admin';

export interface AdminTokenPayload extends JwtPayload {
  sub: string;
  typ: 'admin';
  role: string;
}

export function signAdminToken(adminId: string, role: string): string {
  return jwt.sign({ sub: adminId, typ: 'admin', role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ADMIN_TOKEN_TTL as jwt.SignOptions['expiresIn'],
    issuer: ISSUER,
    audience: AUDIENCE,
  });
}

export function verifyAdminToken(token: string): AdminTokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (
      typeof payload === 'string' ||
      payload.typ !== 'admin' ||
      typeof payload.sub !== 'string' ||
      typeof payload.role !== 'string'
    ) {
      throw new UnauthorizedError('Token tidak valid.');
    }

    return payload as AdminTokenPayload;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError('Sesi admin tidak valid atau sudah berakhir.');
  }
}
