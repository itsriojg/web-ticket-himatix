import { Link } from 'react-router-dom';
import { useAcara } from '@/hooks/useAcara';
import { Container } from '@/components/ui/Container';
import { Card, EmptyState, SectionHeading, Skeleton } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { buttonClasses } from '@/components/ui/Button';
import { Icon } from '@/components/Icon';
import { formatDate, formatRupiah } from '@/lib/format';
import type { JenisTiket } from '@/types/exporia';

const steps = [
  {
    icon: 'ticket' as const,
    title: 'Pilih Tiket',
    description: 'Pilih jenis tiket yang diinginkan, isi data diri, dan jawab CAPTCHA.',
  },
  {
    icon: 'qr' as const,
    title: 'Bayar via QRIS',
    description: 'Transfer sejumlah nominal + kode unik lewat QRIS statis yang tersedia.',
  },
  {
    icon: 'upload' as const,
    title: 'Upload Bukti',
    description: 'Unggah bukti bayar JPG/PNG. Pesanan dengan bukti tidak akan kedaluwarsa.',
  },
  {
    icon: 'sparkles' as const,
    title: 'Tiket QR Terbit',
    description: 'Setelah admin verifikasi, tiket QR muncul di halaman Tiket Saya.',
  },
];

const faqs = [
  {
    question: 'Apakah harus punya akun untuk membeli tiket?',
    answer:
      'Tidak perlu. Cukup isi nama, NIM, dan prodi. Kamu akan mendapat kode pesanan dan link unik untuk membuka Tiket Saya.',
  },
  {
    question: 'Bagaimana cara membayar?',
    answer:
      'Scan QRIS yang tampil di halaman pembayaran, lalu bayar sesuai total nominal yang sudah termasuk kode unik 100 sampai 999. Setelah itu unggah bukti bayar.',
  },
  {
    question: 'Berapa lama batas waktu pembayaran?',
    answer:
      'Pesanan tanpa bukti bayar otomatis kedaluwarsa setelah 24 jam. Jika sudah upload bukti, pesanan tidak kedaluwarsa dan menunggu verifikasi admin.',
  },
  {
    question: 'Apa yang didapat tiket Terusan?',
    answer:
      'Tiket Terusan mencakup Seminar Nasional (23 Januari) dan Malam Puncak (24 Januari). Kamu mendapat dua QR, satu QR untuk masing-masing sesi.',
  },
  {
    question: 'Bagaimana pendaftaran Lomba Futsal?',
    answer:
      'Satu pesanan untuk satu tim berisi 5 pemain. Kuota maksimal 8 tim. Setiap pemain mendapat satu QR untuk absensi. Penggantian pemain dapat dilakukan melalui admin.',
  },
];

function TicketCard({
  ticket,
  canBuy,
}: {
  ticket: JenisTiket;
  canBuy: boolean;
}) {
  const isFutsal = ticket.kode === 'futsal';
  const accent = isFutsal
    ? 'from-brand to-[#4CA9FF]'
    : ticket.kode === 'terusan'
      ? 'from-coral to-sunny'
      : ticket.kode === 'seminar'
        ? 'from-[#1d73c4] to-sky'
        : 'from-[#5a3dd8] to-bubblegum';
  const available = canBuy && ticket.aktif;

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className={`h-2 bg-gradient-to-r ${accent}`} />
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
              {isFutsal ? 'Pendaftaran Tim' : 'Tiket Masuk'}
            </p>
            <h3 className="mt-1.5 font-display text-xl font-extrabold text-ink">{ticket.nama}</h3>
          </div>
          {!ticket.aktif ? <Badge variant="coral">Nonaktif</Badge> : null}
        </div>

        <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-soft">{ticket.deskripsi}</p>

        {ticket.paketIsi.length > 0 ? (
          <div className="mt-4 space-y-1.5">
            {ticket.paketIsi.map((item) => (
              <p key={item.sesi} className="flex items-center gap-2 text-sm font-medium text-ink">
                <Icon name="check" className="h-4 w-4 text-brand" />
                {item.namaSesi}
              </p>
            ))}
          </div>
        ) : null}

        <div className="mt-5 flex items-end justify-between gap-3 border-t border-ink/5 pt-4">
          <div>
            <p className="text-xs font-medium text-ink-soft">
              {isFutsal ? 'Per tim (5 pemain)' : 'Harga'}
            </p>
            <p className="font-display text-2xl font-extrabold text-ink">
              {formatRupiah(ticket.harga)}
            </p>
          </div>
          <Link
            to={isFutsal ? '/pesan-futsal' : `/pesan?tiket=${ticket.kode}`}
            className={buttonClasses(
              available ? 'primary' : 'outline',
              'md',
              !available ? 'pointer-events-none opacity-50' : '',
            )}
            aria-disabled={!available}
          >
            {available ? 'Pilih Tiket' : 'Tidak Tersedia'}
            <Icon name="arrow-right" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </Card>
  );
}

export function HomePage() {
  const { data: acara, isLoading, isError } = useAcara();

  if (isLoading) {
    return (
      <Container className="py-16">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="mt-4 h-5 w-1/2" />
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-72" />
          ))}
        </div>
      </Container>
    );
  }

  if (isError || !acara) {
    return (
      <Container className="py-20">
        <EmptyState
          icon="alert"
          title="Gagal memuat data acara"
          description="Pastikan server backend berjalan, lalu muat ulang halaman ini."
        />
      </Container>
    );
  }

  const canBuy = acara.penjualanStatus === 'aktif';
  const ticketTypes = [...acara.jenisTiket].sort((a, b) => a.urutan - b.urutan);

  return (
    <div>
      <section className="relative overflow-hidden">
        <Container className="grid gap-10 py-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-20">
          <div>
            <Badge variant="brand" icon="sparkles">
              HIMATIF Universitas Tangerang Raya
            </Badge>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] text-ink sm:text-5xl lg:text-6xl">
              {acara.nama}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
              Seminar Nasional, Lomba Futsal, dan Malam Puncak dalam satu rangkaian kegiatan.
              Beli tiket tanpa akun, bayar via QRIS, lalu terima tiket QR di halaman Tiket Saya.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#tiket" className={buttonClasses('primary', 'lg')}>
                Beli Tiket Sekarang
                <Icon name="arrow-right" className="h-5 w-5" />
              </a>
              <Link to="/tiket-saya" className={buttonClasses('outline', 'lg')}>
                <Icon name="qr" className="h-5 w-5" />
                Tiket Saya
              </Link>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-ink/5 bg-white/80 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon name="calendar" className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink-soft">Tanggal</p>
                  <p className="text-sm font-bold text-ink">
                    23 sampai 24 Januari 2027
                  </p>
                  <p className="text-xs text-ink-soft">
                    {formatDate(acara.tanggalMulai)} sampai {formatDate(acara.tanggalSelesai)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-ink/5 bg-white/80 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sunny-soft text-[#a87a00]">
                  <Icon name="map-pin" className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink-soft">Lokasi</p>
                  <p className="text-sm font-bold text-ink">{acara.lokasi}</p>
                  <p className="text-xs text-ink-soft">Futsal di Futsal King 2, Tigaraksa</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -left-4 -top-4 hidden h-24 w-24 rounded-full bg-sunny/60 blur-2xl lg:block" />
            <Card className="relative overflow-hidden p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-extrabold text-ink">Info Tiket</h2>
                <Badge variant={canBuy ? 'mint' : 'coral'}>
                  {acara.penjualanStatus === 'aktif'
                    ? 'Penjualan Dibuka'
                    : acara.penjualanStatus === 'belum_dibuka'
                      ? 'Belum Dibuka'
                      : 'Penjualan Ditutup'}
                </Badge>
              </div>
              <ul className="mt-5 space-y-3">
                {ticketTypes.map((ticket) => (
                  <li
                    key={ticket.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-ink/5 bg-cream px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">{ticket.nama}</p>
                      <p className="text-xs text-ink-soft">
                        {ticket.kode === 'futsal' ? 'per tim · 5 pemain' : 'per orang'}
                      </p>
                    </div>
                    <p className="shrink-0 font-display text-base font-extrabold text-brand">
                      {formatRupiah(ticket.harga)}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="mt-5 rounded-2xl bg-brand-soft px-4 py-3 text-xs leading-relaxed text-brand-dark">
                <strong>Tanpa akun!</strong> Simpan kode pesanan dan link unik setelah checkout untuk
                membuka Tiket Saya.
              </div>
            </Card>
          </div>
        </Container>
      </section>

      <section id="tiket" className="scroll-mt-24 py-10 sm:py-14">
        <Container>
          <SectionHeading
            eyebrow="Pilihan Tiket"
            title="Pilih tiket Exporia kamu"
            description="Harga dan kuota dapat berubah sewaktu-waktu. Harga final dihitung sistem saat pesanan dibuat."
          />

          {!canBuy ? (
            <Alert variant="warning" title="Penjualan tiket belum/tidak dibuka" className="mt-6">
              {acara.penjualanStatus === 'belum_dibuka'
                ? `Penjualan akan dibuka pada ${acara.penjualanBukaAt ? formatDate(acara.penjualanBukaAt) : 'waktu yang diumumkan admin'}.`
                : 'Penjualan tiket sedang ditutup. Silakan hubungi admin untuk informasi lebih lanjut.'}
            </Alert>
          ) : null}

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {ticketTypes.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} canBuy={canBuy} />
            ))}
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-14">
        <Container>
          <SectionHeading
            eyebrow="Cara Membeli"
            title="Empat langkah, tiket QR siap dipakai"
            description="Alur pembelian dibuat sederhana supaya kamu bisa langsung fokus ke acara."
          />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <Card key={step.title} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                    <Icon name={step.icon} className="h-5 w-5" />
                  </span>
                  <span className="font-display text-3xl font-extrabold text-ink/10">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.description}</p>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      <section id="jadwal" className="scroll-mt-24 py-10 sm:py-14">
        <Container>
          <SectionHeading
            eyebrow="Rangkaian Acara"
            title="Jadwal Exporia HIMATIF 2027"
            description="Satu akhir pekan penuh kegiatan. Pastikan kamu membawa QR tiket yang sesuai sesi."
          />
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <Card className="p-6">
              <Badge variant="sky" icon="calendar">
                Sabtu, 23 Januari 2027
              </Badge>
              <h3 className="mt-4 font-display text-xl font-extrabold text-ink">Seminar Nasional</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                &ldquo;Build Your Future in the Digital Era&rdquo; yang mengembangkan potensi generasi
                muda melalui inovasi dan teknologi.
              </p>
              <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
                <Icon name="map-pin" className="h-4 w-4 text-brand" />
                Kampus Universitas Tangerang Raya
              </p>
            </Card>
            <Card className="p-6">
              <Badge variant="sunny" icon="trophy">
                Sabtu, 23 Januari 2027
              </Badge>
              <h3 className="mt-4 font-display text-xl font-extrabold text-ink">Lomba Futsal</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Turnamen futsal antar tim mahasiswa. Maksimal 8 tim, masing-masing 5 pemain dengan
                satu QR per pemain untuk absensi.
              </p>
              <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
                <Icon name="map-pin" className="h-4 w-4 text-brand" />
                Futsal King 2, Tigaraksa
              </p>
            </Card>
            <Card className="p-6">
              <Badge variant="brand" icon="sparkles">
                Minggu, 24 Januari 2027
              </Badge>
              <h3 className="mt-4 font-display text-xl font-extrabold text-ink">Malam Puncak</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Penutupan rangkaian Exporia HIMATIF 2027 dengan hiburan dan pengumuman juara.
              </p>
              <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
                <Icon name="map-pin" className="h-4 w-4 text-brand" />
                Kampus Universitas Tangerang Raya
              </p>
            </Card>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-14">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <SectionHeading
                eyebrow="FAQ"
                title="Pertanyaan yang sering ditanya"
                description="Masih ada kendala? Klik tombol WhatsApp di pojok kanan bawah untuk menghubungi admin."
              />
              <Link to="/tiket-saya" className={buttonClasses('secondary', 'md', 'mt-6')}>
                <Icon name="search" className="h-4 w-4" />
                Cek Pesanan Saya
              </Link>
            </div>
            <div className="space-y-3">
              {faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-ink/5 bg-white p-5 shadow-soft"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-ink">
                    {faq.question}
                    <Icon
                      name="chevron-right"
                      className="h-4 w-4 shrink-0 text-brand transition group-open:rotate-90"
                    />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
