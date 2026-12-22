import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/ui/Logo';
import { Container } from '@/components/ui/Container';

const navItems = [
  { to: '/', label: 'Beranda' },
  { to: '/#tiket', label: 'Tiket' },
  { to: '/#jadwal', label: 'Jadwal' },
  { to: '/tiket-saya', label: 'Tiket Saya' },
];

export function PublicNavbar() {
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash]);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/5 bg-white/75 backdrop-blur-md">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4 lg:h-18">
          <div className="flex items-center gap-8">
            <Logo />
            <nav className="hidden items-center gap-6 lg:flex" aria-label="Navigasi utama">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="text-sm font-semibold text-ink-soft transition hover:text-brand"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/tiket-saya"
              className="hidden h-10 items-center rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-ink/5 sm:inline-flex"
            >
              Cek Pesanan
            </Link>
            <Link
              to="/admin/login"
              className="hidden h-10 items-center rounded-xl px-3 text-sm font-semibold text-ink-soft transition hover:bg-ink/5 md:inline-flex"
            >
              Admin
            </Link>
            <Link
              to="/#tiket"
              className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(118,86,246,0.9)] transition hover:bg-brand-dark"
            >
              Beli Tiket
            </Link>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink lg:hidden"
              aria-label={open ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={open}
            >
              <Icon name={open ? 'close' : 'menu'} className="h-5 w-5" />
            </button>
          </div>
        </div>
      </Container>

      {open ? (
        <div className="border-t border-ink/5 bg-cream lg:hidden">
          <Container className="space-y-2 py-4">
            <nav className="grid gap-1" aria-label="Navigasi mobile">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-white"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/admin/login"
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-white"
              >
                Masuk Admin
              </Link>
            </nav>
          </Container>
        </div>
      ) : null}
    </header>
  );
}
