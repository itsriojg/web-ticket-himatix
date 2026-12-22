import { createContext, useContext } from 'react';
import type { AdminContext } from '@/types/exporia';

export interface AdminAuthValue {
  admin: AdminContext | null;
  loading: boolean;
  logout: () => Promise<void>;
}

export const AdminAuthContext = createContext<AdminAuthValue | null>(null);

export function useAdminAuth(): AdminAuthValue {
  const value = useContext(AdminAuthContext);
  if (!value) {
    throw new Error('useAdminAuth harus dipakai di dalam AdminAuthProvider');
  }
  return value;
}
