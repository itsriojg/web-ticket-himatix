import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAdminAuth } from '@/features/admin/adminAuthContext';

export function AdminOnly({ children }: { children: ReactNode }) {
  const { admin } = useAdminAuth();
  if (!admin || admin.role !== 'admin') {
    return <Navigate to="/admin/scan" replace />;
  }
  return <>{children}</>;
}
