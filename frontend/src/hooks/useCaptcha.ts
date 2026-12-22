import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface CaptchaData {
  captchaId: string;
  svg: string;
  expiresAt: string;
}

export function useCaptcha() {
  const [nonce, setNonce] = useState(0);
  const query = useQuery({
    queryKey: ['captcha', nonce],
    queryFn: () => api.get<CaptchaData>('/captcha'),
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  });

  return {
    captcha: query.data,
    loading: query.isLoading || query.isFetching,
    error: query.isError,
    refresh: () => setNonce((value) => value + 1),
  };
}
