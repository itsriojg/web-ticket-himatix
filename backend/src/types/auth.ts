import type { Request } from 'express';

export type AdminRole = 'admin' | 'petugas';

export interface AdminContext {
  id: string;
  nama: string;
  email: string;
  role: AdminRole;
}

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export function getRequestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
  };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AdminContext;
      validated?: unknown;
      validatedBySource?: Partial<Record<'body' | 'query' | 'params', unknown>>;
    }
  }
}
