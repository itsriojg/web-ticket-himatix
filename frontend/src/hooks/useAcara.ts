import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Acara } from '@/types/exporia';

export function useAcara() {
  return useQuery({
    queryKey: ['acara'],
    queryFn: () => api.get<Acara>('/acara'),
    staleTime: 30_000,
  });
}
