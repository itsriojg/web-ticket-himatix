import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { AdminContext } from '@/types/exporia';
import { AdminAuthContext } from './adminAuthContext';

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['admin-me'],
    queryFn: () => api.get<{ admin: AdminContext }>('/admin/auth/me'),
    retry: false,
    staleTime: 60_000,
  });

  const value = useMemo(
    () => ({
      admin: meQuery.data?.admin ?? null,
      loading: meQuery.isLoading,
      logout: async () => {
        try {
          await api.post('/admin/auth/logout');
        } catch {
          // Tetap bersihkan sesi lokal bila request logout gagal.
        }
        queryClient.clear();
        navigate('/admin/login', { replace: true });
      },
    }),
    [meQuery.data?.admin, meQuery.isLoading, navigate, queryClient],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}
