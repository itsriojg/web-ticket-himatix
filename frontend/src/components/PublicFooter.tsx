import { Link } from 'react-router-dom';
import { Logo } from './ui/Logo';
import { Container } from './ui/Container';
import { Icon } from './Icon';

export function PublicFooter() {
  return (
    <footer className="relative mt-20 overflow-hidden bg-ink text-white">
      <div
        className="pointer-events-none absolute -left-24 top-0 h-64 w-64 rounded-full opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle,#7656F6,transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle,#FFCA45,transparent 70%)' }}
        aria-hidden="true"
      />

      <Container className="relative py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <Logo variant="light" withTagline />
            <p className="mt-5 text-sm leading-relaxed text-white/70">
              Situs resmi tiket Exporia HIMATIF 2027. Seminar Nasional, Lomba Futsal, dan Malam
              Puncak dalam satu rangkaian kegiatan.
            </p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80">
              <Icon name="sparkles" className="h-3.5 w-3.5 text-sunny" />
              Mengembangkan Potensi Generasi Muda di Era Digital
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-white/60">
              Navigasi
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link to="/" className="text-sm text-white/80 transition hover:text-sunny">
                  Beranda
                </Link>
              </li>
              <li>
                <Link to="/#tiket" className="text-sm text-white/80 transition hover:text-sunny">
                  Daftar Tiket
                </Link>
              </li>
              <li>
                <Link to="/#jadwal" className="text-sm text-white/80 transition hover:text-sunny">
                  Jadwal Kegiatan
                </Link>
              </li>
              <li>
                <Link to="/tiket-saya" className="text-sm text-white/80 transition hover:text-sunny">
                  Tiket Saya
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-white/60">
              Bantuan
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link to="/tiket-saya" className="text-sm text-white/80 transition hover:text-sunny">
                  Cek Pesanan
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-sm text-white/80 transition hover:text-sunny">
                  Masuk Admin
                </Link>
              </li>
              <li className="text-sm text-white/80">Hubungi admin via tombol WhatsApp</li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-white/60">
              Lokasi
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li className="flex gap-2">
                <Icon name="map-pin" className="mt-0.5 h-4 w-4 shrink-0 text-sunny" />
                Kampus Universitas Tangerang Raya (UNTARA)
              </li>
              <li className="flex gap-2">
                <Icon name="trophy" className="mt-0.5 h-4 w-4 shrink-0 text-sunny" />
                Futsal di Futsal King 2, Tigaraksa
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} HIMATIX · Exporia HIMATIF 2027. Semua hak dilindungi.</p>
          <p className="flex items-center gap-1.5">
            Dibuat dengan
            <Icon name="star" className="h-3.5 w-3.5 text-sunny" />
            oleh HIMATIF UNTARA.
          </p>
        </div>
      </Container>
    </footer>
  );
}
