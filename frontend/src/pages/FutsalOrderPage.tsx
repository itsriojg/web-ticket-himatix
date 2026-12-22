import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import type { Pesanan } from '@/types/exporia';

interface MemberForm {
  nama: string;
  nim: string;
  prodi: string;
}

const emptyMember = (): MemberForm => ({ nama: '', nim: '', prodi: '' });

export function FutsalOrderPage() {
  const navigate = useNavigate();
  const { data: acara, isLoading, isError } = useAcara();
  const { captcha, loading: captchaLoading, refresh: refreshCaptcha } = useCaptcha();

  const [buyer, setBuyer] = useState({ nama: '', nim: '', prodi: '', asalKampus: '' });
  const [namaTim, setNamaTim] = useState('');
  const [members, setMembers] = useState<MemberForm[]>(() =>
    Array.from({ length: 5 }, emptyMember),
  );
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const futsal = acara?.jenisTiket.find((ticket) => ticket.kode === 'futsal');
  const canBuy = acara?.penjualanStatus === 'aktif' && Boolean(futsal?.aktif);

  function updateMember(index: number, patch: Partial<MemberForm>) {
    setMembers((current) =>
      current.map((member, memberIndex) =>
        memberIndex === index ? { ...member, ...patch } : member,
      ),
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    if (!futsal) {
      setError('Jenis tiket futsal tidak tersedia.');
      return;
    }
    if (!captcha) {
      setError('CAPTCHA belum dimuat. Klik muat ulang.');
      return;
    }

    const memberNims = members.map((member) => member.nim.trim().toUpperCase());
    if (new Set(memberNims).size !== memberNims.length) {
      setError('NIM antar anggota tim tidak boleh sama.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.post<Pesanan & { linkToken: string; link: string }>('/pesanan', {
        captchaId: captcha.captchaId,
        captchaAnswer,
        nama: buyer.nama,
        nim: buyer.nim,
        prodi: buyer.prodi,
        asalKampus: buyer.asalKampus || null,
        items: [{ jenisTiketId: futsal.id, qty: 1 }],
        futsal: {
          namaTim,
          anggota: members.map((member) => ({
            nama: member.nama,
            nim: member.nim,
            prodi: member.prodi,
          })),
        },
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
        setError('Gagal membuat pesanan futsal. Silakan coba lagi.');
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
        <Skeleton className="mt-6 h-[600px]" />
      </Container>
    );
  }

  if (isError || !acara || !futsal) {
    return (
      <Container className="py-20">
        <EmptyState
          icon="alert"
          title="Pendaftaran futsal tidak tersedia"
          description="Data futsal belum tersedia atau gagal dimuat."
        />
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
        <Badge variant="brand">Pendaftaran Tim Futsal</Badge>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-ink sm:text-4xl">
          Daftarkan Tim Futsal
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Satu pesanan untuk satu tim berisi <strong>5 pemain</strong>. Kuota maksimal 8 tim dan
          slot ditahan selama pesanan belum kedaluwarsa.
        </p>
      </div>

      <div className="mt-5 grid max-w-3xl gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Icon name="trophy" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-ink-soft">Biaya pendaftaran</p>
            <p className="font-display text-lg font-extrabold text-ink">
              {formatRupiah(futsal.harga)} / tim
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sunny-soft text-[#a87a00]">
            <Icon name="map-pin" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-ink-soft">Lokasi &amp; waktu</p>
            <p className="text-sm font-bold text-ink">Futsal King 2 · 23 Jan 2027</p>
          </div>
        </Card>
      </div>

      {!canBuy ? (
        <Alert variant="warning" title="Pendaftaran futsal sedang ditutup" className="mt-5 max-w-3xl">
          Kuota penuh atau pendaftaran sedang dinonaktifkan admin. Silakan hubungi admin.
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-7 space-y-6">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-lg font-extrabold text-ink">1. Data Pembeli / Penanggung Jawab</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Input
              label="Nama Lengkap"
              required
              value={buyer.nama}
              onChange={(event) => setBuyer({ ...buyer, nama: event.target.value })}
              error={fieldErrors.nama}
              placeholder="Nama penanggung jawab tim"
            />
            <Input
              label="NIM Pembeli"
              required
              value={buyer.nim}
              onChange={(event) => setBuyer({ ...buyer, nim: event.target.value })}
              error={fieldErrors.nim}
              placeholder="Contoh 20230001"
            />
            <Input
              label="Program Studi"
              required
              value={buyer.prodi}
              onChange={(event) => setBuyer({ ...buyer, prodi: event.target.value })}
              error={fieldErrors.prodi}
              placeholder="Contoh Informatika"
            />
            <Input
              label="Asal Kampus (opsional)"
              value={buyer.asalKampus}
              onChange={(event) => setBuyer({ ...buyer, asalKampus: event.target.value })}
              error={fieldErrors.asalKampus}
              placeholder="Contoh UNTARA"
            />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-lg font-extrabold text-ink">2. Identitas Tim</h2>
          <div className="mt-4 max-w-md">
            <Input
              label="Nama Tim"
              required
              value={namaTim}
              onChange={(event) => setNamaTim(event.target.value)}
              error={fieldErrors.namaTim ?? fieldErrors['futsal.namaTim']}
              placeholder="Contoh Garuda FC"
            />
          </div>

          <div className="mt-5 space-y-4">
            {members.map((member, index) => (
              <div key={index} className="rounded-2xl border border-ink/10 bg-cream p-4">
                <p className="mb-3 text-sm font-bold text-ink">
                  Pemain {index + 1}{' '}
                  {index === 0 ? <span className="font-normal text-ink-soft">(kapten)</span> : null}
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Nama"
                    required
                    value={member.nama}
                    onChange={(event) => updateMember(index, { nama: event.target.value })}
                    error={
                      fieldErrors[`futsal.anggota.${index}.nama`] ??
                      fieldErrors['futsal.anggota']
                    }
                    placeholder="Nama pemain"
                  />
                  <Input
                    label="NIM"
                    required
                    value={member.nim}
                    onChange={(event) => updateMember(index, { nim: event.target.value })}
                    error={fieldErrors[`futsal.anggota.${index}.nim`]}
                    placeholder="NIM"
                  />
                  <Input
                    label="Prodi"
                    required
                    value={member.prodi}
                    onChange={(event) => updateMember(index, { prodi: event.target.value })}
                    error={fieldErrors[`futsal.anggota.${index}.prodi`]}
                    placeholder="Prodi"
                  />
                </div>
              </div>
            ))}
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

        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-ink-soft">Total nominal dasar</p>
              <p className="font-display text-2xl font-extrabold text-ink">
                {formatRupiah(futsal.harga)}
              </p>
              <p className="text-xs text-ink-soft">+ kode unik Rp100 sampai Rp999 saat pesanan dibuat</p>
            </div>
            <Button type="submit" size="lg" loading={submitting} disabled={!canBuy}>
              Daftarkan Tim
              <Icon name="arrow-right" className="h-5 w-5" />
            </Button>
          </div>
          <div className="mt-4">
            <FormErrorAlert message={error} />
          </div>
        </Card>
      </form>
    </Container>
  );
}
