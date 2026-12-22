import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAdminAuth } from '@/features/admin/adminAuthContext';
import { Logo } from '@/components/ui/Logo';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/Icon';
import { FloatingWhatsApp } from '@/components/FloatingWhatsApp';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: '/admin', label: 'Ringkasan', icon: 'grid', end: true, adminOnly: true },
  { to: '/admin/pesanan', label: 'Pesanan', icon: 'ticket', adminOnly: true },
  { to: '/admin/futsal', label: 'Tim Futsal', icon: 'trophy', adminOnly: true },
  { to: '/admin/tiket', label: 'Tiket & Acara', icon: 'tools', adminOnly: true },
  { to: '/admin/offline', label: 'Kode Offline', icon: 'download', adminOnly: true },
  { to: '/admin/scan', label: 'Scan QR', icon: 'qr' },
];

export function AdminLayout() {
  const { admin, loading, logout } = useAdminAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream text-brand">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  const visibleNav = navItems.filter((item) => !item.adminOnly || admin.role === 'admin');

  const sidebar = (
    <nav className="space-y-1" aria-label="Navigasi admin">
      {visibleNav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              isActive
                ? 'bg-brand text-white shadow-[0_12px_24px_-14px_rgba(118,86,246,0.9)]'
                : 'text-ink-soft hover:bg-brand-soft hover:text-brand-dark'
            }`
          }
        >
          <Icon name={item.icon} className="h-4.5 w-4.5" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto flex min-h-screen max-w-[1400px]">
        <aside className="hidden w-64 shrink-0 border-r border-ink/5 bg-white p-5 lg:flex lg:flex-col print:hidden">
          <Logo />
          <div className="mt-8 flex-1">{sidebar}</div>
          <div className="rounded-2xl border border-ink/5 bg-cream p-3">
            <div className="flex items-center gap-2.5">
              <Avatar name={admin.nama} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{admin.nama}</p>
                <p className="truncate text-xs text-ink-soft">{admin.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-ink/10 bg-white px-3 py-2 text-xs font-semibold text-ink transition hover:border-coral hover:text-coral"
            >
              <Icon name="logout" className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-ink/5 bg-white/85 backdrop-blur-md print:hidden">
            <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMenuOpen((value) => !value)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink lg:hidden"
                  aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
                >
                  <Icon name={menuOpen ? 'close' : 'menu'} className="h-5 w-5" />
                </button>
                <div className="lg:hidden">
                  <Logo />
                </div>
                <div className="hidden lg:block">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">
                    Dashboard Exporia
                  </p>
                  <p className="text-sm font-bold text-ink">HIMATIX Admin Panel</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={admin.role === 'admin' ? 'brand' : 'sky'}>
                  {admin.role === 'admin' ? 'Admin' : 'Petugas Scan'}
                </Badge>
                <div className="hidden items-center gap-2 sm:flex">
                  <Avatar name={admin.nama} size="sm" />
                  <span className="max-w-[140px] truncate text-sm font-semibold text-ink">
                    {admin.nama}
                  </span>
                </div>
              </div>
            </div>
            {menuOpen ? (
              <div className="border-t border-ink/5 bg-white px-4 py-4 lg:hidden">
                {sidebar}
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-ink/10 bg-cream px-3 py-2.5 text-sm font-semibold text-ink"
                >
                  <Icon name="logout" className="h-4 w-4" />
                  Keluar
                </button>
              </div>
            ) : null}
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
      <FloatingWhatsApp />
    </div>
  );
}
