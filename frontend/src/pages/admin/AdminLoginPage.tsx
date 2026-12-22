import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { SiteBackground } from '@/components/SiteBackground';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Logo } from '@/components/ui/Logo';
import { Icon } from '@/components/Icon';
import { FloatingWhatsApp } from '@/components/FloatingWhatsApp';
import type { AdminContext } from '@/types/exporia';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await api.post<{ admin: AdminContext }>('/admin/auth/login', {
        email,
        password,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-me'] });
      navigate(result.admin.role === 'petugas' ? '/admin/scan' : '/admin', { replace: true });
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <SiteBackground veil="strong" />
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <Card className="p-6 sm:p-8">
          <div className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Icon name="shield" className="h-6 w-6" />
            </span>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">Masuk Admin</h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Panel admin HIMATIX untuk verifikasi pembayaran, kelola tiket, dan scan QR.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="Email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@himatix.dev"
              icon="mail"
            />
            <Input
              label="Password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Masukkan password"
              icon="lock"
            />
            {error ? (
              <Alert variant="error" title="Gagal masuk">
                {error}
              </Alert>
            ) : null}
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Masuk
              <Icon name="arrow-right" className="h-5 w-5" />
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-ink-soft">
            Bukan admin?{' '}
            <Link to="/" className="font-semibold text-brand hover:underline">
              Kembali ke halaman tiket
            </Link>
          </p>
        </Card>
      </div>
      <FloatingWhatsApp />
    </div>
  );
}
