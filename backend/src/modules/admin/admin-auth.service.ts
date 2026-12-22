import { db } from '../../database/knex';
import { UnauthorizedError } from '../../utils/errors';
import { verifyPassword } from '../../utils/password';
import { signAdminToken } from '../../utils/tokens';
import type { AdminContext, AdminRole } from '../../types/auth';
import type { AdminLoginInput } from './admin-auth.schema';

interface AdminRow {
  id: string;
  nama: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  aktif: number | boolean;
}

export async function loginAdmin(
  input: AdminLoginInput,
): Promise<{ admin: AdminContext; token: string }> {
  const row = await db<AdminRow>('admin').where({ email: input.email.trim().toLowerCase() }).first();
  if (!row) {
    throw new UnauthorizedError('Email atau password salah.');
  }
  const valid = await verifyPassword(row.password_hash, input.password);
  if (!valid) {
    throw new UnauthorizedError('Email atau password salah.');
  }
  if (!row.aktif) {
    throw new UnauthorizedError('Akun admin ini sedang tidak aktif.');
  }

  const now = new Date();
  await db('admin').where({ id: row.id }).update({ last_login_at: now, updated_at: now });
  const role: AdminRole = row.role === 'petugas' ? 'petugas' : 'admin';
  const admin: AdminContext = {
    id: row.id,
    nama: row.nama,
    email: row.email,
    role,
  };
  return { admin, token: signAdminToken(admin.id, admin.role) };
}
