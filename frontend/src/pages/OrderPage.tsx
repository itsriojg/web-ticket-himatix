import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAcara } from '@/hooks/useAcara';
import { useCaptcha } from '@/hooks/useCaptcha';
import { api } from '@/lib/api';
import { isApiError } from '@/lib/errors';
import { formatRupiah } from '@/lib/format';
import { Container } from '@/components/ui/Container';
import { Card, EmptyState, Skeleton } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Icon } from '@/components/Icon';
import { CaptchaField, FormErrorAlert } from '@/components/CaptchaField';
import type { JenisTiket, Pesanan } from '@/types/exporia';

function TicketSelector({
  ticket,
  qty,
  onChange,
}: {
  ticket: JenisTiket;
  qty: number;
  onChange: (value: number) => void;
}) {
  return (
    <div
      className={`rounded-2xl border-2 p-4 transition ${
        qty > 0 ? 'border-brand bg-brand-soft/40' : 'border-ink/10 bg-white'
      } ${!ticket.aktif ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-base font-bold text-ink">{ticket.nama}</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">{ticket.deskripsi}</p>
          {ticket.paketIsi.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ticket.paketIsi.map((item) => (
                <Badge key={item.sesi} variant="sky">
                  {item.namaSesi}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
        <p className="shrink-0 text-sm font-extrabold text-brand">{formatRupiah(ticket.harga)}</p>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-ink-soft">Jumlah tiket (maks. 10)</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(Math.max(0, qty - 1))}
            disabled={!ticket.aktif || qty <= 0}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink transition hover:border-brand hover:text-brand disabled:opacity-40"
            aria-label={`Kurangi ${ticket.nama}`}
          >
            <Icon name="minus" className="h-4 w-4" />
          </button>
          <span className="w-8 text-center font-display text-lg font-bold text-ink">{qty}</span>
          <button
            type="button"
            onClick={() => onChange(Math.min(10, qty + 1))}
            disabled={!ticket.aktif || qty >= 10}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink transition hover:border-brand hover:text-brand disabled:opacity-40"
            aria-label={`Tambah ${ticket.nama}`}
          >
            <Icon name="plus" className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialKode = searchParams.get('tiket');
  const { data: acara, isLoading, isError } = useAcara();
  const { captcha, loading: captchaLoading, refresh: refreshCaptcha } = useCaptcha();

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [initialized, setInitialized] = useState(false);
  const [form, setForm] = useState({
    nama: '',
    nim: '',
    prodi: '',
    asalKampus: '',
  });
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const regularTickets = useMemo(
    () =>
      (acara?.jenisTiket ?? [])
        .filter((ticket) => ticket.kode !== 'futsal')
        .sort((a, b) => a.urutan - b.urutan),
    [acara],
  );

  useEffect(() => {
    if (!acara || initialized) {
      return;
    }
    const selected = regularTickets.find(
      (ticket) => ticket.kode === initialKode && ticket.aktif,
    );
    const initial: Record<string, number> = {};
    regularTickets.forEach((ticket) => {
      initial[ticket.id] = 0;
    });
    if (selected) {
      initial[selected.id] = 1;
    } else {
      const firstActive = regularTickets.find((ticket) => ticket.aktif);
      if (firstActive) {
        initial[firstActive.id] = 1;
      }
    }
    setQuantities(initial);
    setInitialized(true);
  }, [acara, initialized, initialKode, regularTickets]);

  const selectedItems = regularTickets
    .map((ticket) => ({
      ticket,
      qty: quantities[ticket.id] ?? 0,
    }))
    .filter((item) => item.qty > 0);

  const nominal = selectedItems.reduce((total, item) => total + item.ticket.harga * item.qty, 0);
  const canBuy = acara?.penjualanStatus === 'aktif';

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    if (selectedItems.length === 0) {
      setError('Pilih minimal satu tiket terlebih dahulu.');
      return;
    }
    if (!captcha) {
      setError('CAPTCHA belum dimuat. Klik muat ulang.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.post<Pesanan & { linkToken: string; link: string }>('/pesanan', {
        captchaId: captcha.captchaId,
        captchaAnswer,
        nama: form.nama,
        nim: form.nim,
        prodi: form.prodi,
        asalKampus: form.asalKampus || null,
        items: selectedItems.map((item) => ({
          jenisTiketId: item.ticket.id,
          qty: item.qty,
        })),
      });
      navigate(`/bayar/${result.kodePesanan}?token=${encodeURIComponent(result.linkToken)}`);
    } catch (submitError) {
      const details: Record<string, string> = {};
      if (isApiError(submitError)) {
        submitError.details.forEach((detail) => {
          if (detail.field) {
            details[detail.field] = detail.message;
          }
        });
        setError(submitError.message);
        if (submitError.message.toLowerCase().includes('captcha') || details.captchaAnswer) {
          refreshCaptcha();
          setCaptchaAnswer('');
        }
      } else {
        setError('Gagal membuat pesanan. Silakan coba lagi.');
      }
      setFieldErrors(details);
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <Container className="py-12">
        <Skeleton className="h-10 w-1/2" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <Skeleton className="h-[480px]" />
          <Skeleton className="h-[420px]" />
        </div>
      </Container>
    );
  }

  if (isError || !acara) {
    return (
      <Container className="py-20">
        <EmptyState icon="alert" title="Data acara gagal dimuat" description="Coba muat ulang halaman." />
      </Container>
    );
  }

  return (
    <Container className="py-10 sm:py-12">
      <Link to="/" className={buttonClasses('ghost', 'sm', '-ml-2 mb-3')}>
        <Icon name="arrow-left" className="h-4 w-4" />
        Kembali ke Beranda
      </Link>
      <div className="max-w-2xl">
        <Badge variant="brand">Checkout Tanpa Akun</Badge>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-ink sm:text-4xl">
          Pesan Tiket Exporia
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Pilih jenis tiket dan jumlahnya, lengkapi data pembeli, lalu jawab CAPTCHA. Kode unik
          pembayaran akan ditambahkan otomatis setelah pesanan dibuat.
        </p>
      </div>

      {!canBuy ? (
        <Alert variant="warning" title="Penjualan tiket sedang ditutup" className="mt-5 max-w-3xl">
          Kamu belum bisa membuat pesanan baru saat ini.
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-7 grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">1. Pilih Tiket</h2>
            <div className="mt-4 space-y-3">
              {regularTickets.map((ticket) => (
                <TicketSelector
                  key={ticket.id}
                  ticket={ticket}
                  qty={quantities[ticket.id] ?? 0}
                  onChange={(value) =>
                    setQuantities((current) => ({ ...current, [ticket.id]: value }))
                  }
                />
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-sunny-soft px-4 py-3 text-sm text-[#7a5900]">
              Mau daftar <strong>Lomba Futsal</strong>?{' '}
              <Link to="/pesan-futsal" className="font-bold underline">
                Gunakan formulir tim futsal
              </Link>
              .
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">2. Data Pembeli</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Input
                label="Nama Lengkap"
                required
                value={form.nama}
                onChange={(event) => setForm({ ...form, nama: event.target.value })}
                error={fieldErrors.nama}
                placeholder="Nama sesuai identitas"
              />
              <Input
                label="NIM"
                required
                value={form.nim}
                onChange={(event) => setForm({ ...form, nim: event.target.value })}
                error={fieldErrors.nim}
                placeholder="Contoh 20230001"
                hint="Dipakai untuk membuka Tiket Saya."
              />
              <Input
                label="Program Studi"
                required
                value={form.prodi}
                onChange={(event) => setForm({ ...form, prodi: event.target.value })}
                error={fieldErrors.prodi}
                placeholder="Contoh Informatika"
              />
              <Input
                label="Asal Kampus (opsional)"
                value={form.asalKampus}
                onChange={(event) => setForm({ ...form, asalKampus: event.target.value })}
                error={fieldErrors.asalKampus}
                placeholder="Contoh UNTARA"
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">3. Verifikasi CAPTCHA</h2>
            <div className="mt-4">
              <CaptchaField
                svg={captcha?.svg}
                answer={captchaAnswer}
                onAnswerChange={setCaptchaAnswer}
                onRefresh={() => {
                  refreshCaptcha();
                  setCaptchaAnswer('');
                }}
                loading={captchaLoading}
                error={fieldErrors.captchaAnswer}
              />
            </div>
          </Card>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">Ringkasan Pesanan</h2>
            {selectedItems.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-ink/15 px-4 py-6 text-center text-sm text-ink-soft">
                Belum ada tiket dipilih.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {selectedItems.map((item) => (
                  <li key={item.ticket.id} className="flex justify-between gap-3 text-sm">
                    <div>
                      <p className="font-semibold text-ink">{item.ticket.nama}</p>
                      <p className="text-xs text-ink-soft">
                        {item.qty} × {formatRupiah(item.ticket.harga)}
                      </p>
                    </div>
                    <p className="shrink-0 font-bold text-ink">
                      {formatRupiah(item.qty * item.ticket.harga)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 border-t border-ink/5 pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-soft">Nominal dasar</span>
                <span className="font-bold text-ink">{formatRupiah(nominal)}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-sm">
                <span className="text-ink-soft">Kode unik</span>
                <span className="text-xs font-semibold text-brand">+ Rp100 sampai Rp999</span>
              </div>
              <p className="mt-3 rounded-xl bg-cream px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
                Total final (termasuk kode unik) tampil di halaman pembayaran. Bayar tepat sesuai
                nominal agar verifikasi cepat.
              </p>
            </div>

            <FormErrorAlert message={error} />

            <Button
              type="submit"
              size="lg"
              className="mt-5 w-full"
              loading={submitting}
              disabled={!canBuy || selectedItems.length === 0}
            >
              Buat Pesanan
              <Icon name="arrow-right" className="h-5 w-5" />
            </Button>
            <p className="mt-3 text-center text-xs text-ink-soft">
              Dengan melanjutkan, kamu menyimpan kode pesanan &amp; link unik untuk akses tiket.
            </p>
          </Card>
        </div>
      </form>
    </Container>
  );
}
