import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAcara } from '@/hooks/useAcara';
import { api } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { Container } from '@/components/ui/Container';
import { Card, EmptyState, Skeleton } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonClasses } from '@/components/ui/Button';
import { StatusBadge } from '@/components/StatusBadge';
import { Icon } from '@/components/Icon';
import { buildWhatsAppLink } from '@/components/FloatingWhatsApp';
import type { Pesanan } from '@/types/exporia';

function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function remainingLabel(expiredAt: string, now: number): string {
  const diff = new Date(expiredAt).getTime() - now;
  if (diff <= 0) {
    return 'Waktu pembayaran habis';
  }
  const hours = Math.floor(diff / (60 * 60 * 1000));
  const minutes = Math.floor((diff % (60 * 60 * 1000)) / 60_000);
  if (hours > 0) {
    return `Sisa waktu ${hours} jam ${minutes} menit`;
  }
  return `Sisa waktu ${Math.max(minutes, 1)} menit`;
}

export function PaymentPage() {
  const { kode = '' } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { data: acara } = useAcara();
  const now = useNow();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState<'link' | 'kode' | null>(null);

  const orderQuery = useQuery({
    queryKey: ['pesanan', kode, token],
    queryFn: () =>
      api.get<Pesanan>(`/pesanan/${encodeURIComponent(kode)}`, undefined, {
        headers: { 'X-Order-Token': token },
      }),
    enabled: Boolean(kode && token),
    retry: false,
    refetchInterval: (query) => (query.state.data?.status === 'paid' ? false : 15_000),
  });

  const order = orderQuery.data;

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const publicLink = useMemo(() => {
    if (!token) {
      return '';
    }
    return `${window.location.origin}/tiket-saya?token=${encodeURIComponent(token)}`;
  }, [token]);

  const waLink = useMemo(
    () =>
      buildWhatsAppLink(
        acara?.whatsappAdmin,
        `Halo admin HIMATIX Exporia, saya butuh bantuan untuk pesanan ${kode}.`,
      ),
    [acara?.whatsappAdmin, kode],
  );

  async function copyText(text: string, kind: 'link' | 'kode') {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  }

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    setUploadError(null);
    if (!file) {
      setUploadError('Pilih file bukti bayar terlebih dahulu.');
      return;
    }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setUploadError('File harus berupa gambar JPG atau PNG.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Ukuran file maksimal 5 MB.');
      return;
    }
    if (!token) {
      setUploadError('Link pesanan tidak valid.');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    setUploading(true);
    try {
      await api.upload<Pesanan>(`/pesanan/${encodeURIComponent(kode)}/bukti`, formData, {
        headers: { 'X-Order-Token': token },
      });
      setFile(null);
      await orderQuery.refetch();
    } catch (error) {
      setUploadError(getErrorMessage(error));
    } finally {
      setUploading(false);
    }
  }

  if (!kode || !token) {
    return (
      <Container className="py-20">
        <EmptyState
          icon="alert"
          title="Link pembayaran tidak lengkap"
          description="Buka halaman pembayaran melalui link unik yang kamu dapatkan setelah membuat pesanan."
          action={
            <Link to="/tiket-saya" className={buttonClasses('primary', 'md')}>
              Cek Pesanan
            </Link>
          }
        />
      </Container>
    );
  }

  if (orderQuery.isLoading) {
    return (
      <Container className="py-12">
        <Skeleton className="h-9 w-1/2" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Skeleton className="h-[420px]" />
          <Skeleton className="h-[420px]" />
        </div>
      </Container>
    );
  }

  if (orderQuery.isError || !order) {
    return (
      <Container className="py-20">
        <EmptyState
          icon="alert"
          title="Pesanan tidak ditemukan"
          description={getErrorMessage(orderQuery.error)}
          action={
            <Link to="/tiket-saya" className={buttonClasses('primary', 'md')}>
              Ke Halaman Tiket Saya
            </Link>
          }
        />
      </Container>
    );
  }

  const isPending = order.status === 'pending';
  const canUpload = ['pending', 'perlu_dicek'].includes(order.status);
  const qrisUrl = api.assetUrl(acara?.qrisImageUrl);
  const totalItemQty = order.items.reduce((sum, item) => sum + item.qty, 0);

  return (
    <Container className="py-10 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
            Pembayaran Pesanan
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-ink">
            {order.kodePesanan}
          </h1>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {order.status === 'paid' ? (
        <Alert variant="success" title="Pembayaran sudah diverifikasi!" className="mt-6">
          Tiket QR kamu sudah terbit. Buka halaman Tiket Saya untuk melihat dan menyimpan QR.
          <div className="mt-3">
            <Link to={`/tiket-saya?token=${encodeURIComponent(token)}`} className={buttonClasses('primary', 'md')}>
              <Icon name="qr" className="h-4 w-4" />
              Buka Tiket Saya
            </Link>
          </div>
        </Alert>
      ) : null}

      {order.status === 'expired' ? (
        <Alert variant="warning" title="Pesanan sudah kedaluwarsa" className="mt-6">
          Pesanan tanpa bukti bayar otomatis kedaluwarsa setelah {acara?.expiryHours ?? 24} jam dan
          slot (termasuk futsal) sudah dilepas. Silakan buat pesanan baru.
          <div className="mt-3">
            <Link to="/#tiket" className={buttonClasses('primary', 'md')}>
              Buat Pesanan Baru
            </Link>
          </div>
        </Alert>
      ) : null}

      {order.status === 'cancelled' ? (
        <Alert variant="error" title="Pesanan dibatalkan" className="mt-6">
          {order.catatanAdmin || 'Pesanan ini telah dibatalkan oleh admin.'}
        </Alert>
      ) : null}

      {order.hasBukti && ['pending', 'perlu_dicek'].includes(order.status) ? (
        <Alert variant="info" title="Bukti bayar sudah diunggah" className="mt-6">
          Pembayaran sedang menunggu verifikasi admin. Pesanan dengan bukti bayar tidak akan
          kedaluwarsa. Kamu tetap bisa mengunggah ulang bukti bila ada kesalahan.
        </Alert>
      ) : null}

      <div className="mt-7 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          {canUpload ? (
            <Card className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-ink">Scan QRIS &amp; Bayar</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    Bayar tepat sesuai total nominal di samping.
                  </p>
                </div>
                {isPending ? (
                  <span className="rounded-full bg-sunny-soft px-3 py-1 text-xs font-bold text-[#8a6400]">
                    {remainingLabel(order.expiredAt, now)}
                  </span>
                ) : null}
              </div>

              <div className="mt-5 flex flex-col items-center gap-4 rounded-2xl border border-ink/10 bg-cream p-4 sm:flex-row sm:items-start">
                {qrisUrl ? (
                  <img
                    src={qrisUrl}
                    alt="QRIS pembayaran Exporia"
                    className="h-56 w-56 rounded-xl bg-white object-contain p-2 shadow-soft"
                  />
                ) : (
                  <div className="flex h-56 w-56 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink/15 bg-white p-4 text-center text-xs text-ink-soft">
                    <Icon name="qr" className="mb-2 h-10 w-10 text-ink/20" />
                    Gambar QRIS belum diatur admin. Hubungi admin untuk pembayaran.
                  </div>
                )}
                <div className="w-full space-y-2 text-sm">
                  <p className="font-bold text-ink">Total yang harus dibayar</p>
                  <p className="font-display text-3xl font-extrabold text-brand">
                    {formatRupiah(order.totalNominal)}
                  </p>
                  <div className="space-y-1 rounded-xl bg-white px-3 py-2.5 text-xs text-ink-soft">
                    <p className="flex justify-between gap-3">
                      <span>Nominal tiket</span>
                      <span className="font-semibold text-ink">{formatRupiah(order.nominal)}</span>
                    </p>
                    <p className="flex justify-between gap-3">
                      <span>Kode unik</span>
                      <span className="font-semibold text-ink">+{order.kodeUnik}</span>
                    </p>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-soft">
                    Nominal + kode unik ({order.kodeUnik}) wajib dibayar persis, termasuk 3 digit
                    terakhir. {acara?.qrisNama ? `QRIS atas nama ${acara.qrisNama}.` : ''}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-2 text-xs text-ink-soft sm:grid-cols-2">
                <p className="flex items-start gap-2">
                  <Icon name="clock" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                  Batas bayar {formatDateTime(order.expiredAt)} WIB (sampai bukti diunggah).
                </p>
                <p className="flex items-start gap-2">
                  <Icon name="shield" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                  Hanya bukti JPG/PNG maksimal 5 MB yang diterima.
                </p>
              </div>
            </Card>
          ) : null}

          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">Rincian Pesanan</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-soft">Nama pembeli</dt>
                <dd className="font-semibold text-ink">{order.nama}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">NIM</dt>
                <dd className="font-semibold text-ink">{order.nim}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Program studi</dt>
                <dd className="font-semibold text-ink">{order.prodi}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Dibuat pada</dt>
                <dd className="font-semibold text-ink">{formatDateTime(order.createdAt)} WIB</dd>
              </div>
            </dl>

            <ul className="mt-5 space-y-3 border-t border-ink/5 pt-4">
              {order.items.map((item) => (
                <li key={item.jenisTiketId} className="flex justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-ink">{item.nama}</p>
                    <p className="text-xs text-ink-soft">
                      {item.qty} × {formatRupiah(item.hargaSatuan)}
                    </p>
                  </div>
                  <p className="shrink-0 font-bold text-ink">{formatRupiah(item.subtotal)}</p>
                </li>
              ))}
            </ul>

            {order.futsal ? (
              <div className="mt-5 rounded-2xl bg-cream p-4">
                <p className="font-display text-sm font-extrabold text-ink">
                  Tim Futsal {order.futsal.namaTim}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {order.futsal.anggota.map((member, index) => (
                    <li key={member.id} className="flex justify-between gap-3 text-xs text-ink-soft">
                      <span>
                        {index + 1}. {member.nama} ({member.nim})
                      </span>
                      <span>{member.prodi}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-5 space-y-2 border-t border-ink/5 pt-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-soft">Kode pesanan</span>
                <button
                  type="button"
                  onClick={() => copyText(order.kodePesanan, 'kode')}
                  className="inline-flex items-center gap-1.5 font-bold text-ink transition hover:text-brand"
                >
                  {order.kodePesanan}
                  <Icon name={copied === 'kode' ? 'check' : 'copy'} className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-soft">Link Tiket Saya</span>
                <button
                  type="button"
                  onClick={() => copyText(publicLink, 'link')}
                  className="inline-flex items-center gap-1.5 font-bold text-brand transition hover:text-brand-dark"
                >
                  {copied === 'link' ? 'Tersalin!' : 'Salin link unik'}
                  <Icon name={copied === 'link' ? 'check' : 'copy'} className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {canUpload ? (
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-lg font-extrabold text-ink">Upload Bukti Bayar</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Screenshot/struk pembayaran QRIS, format JPG atau PNG, maksimal 5 MB.
              </p>

              <form onSubmit={handleUpload} className="mt-4 space-y-4">
                <label
                  htmlFor="bukti-file"
                  className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand/30 bg-brand-soft/40 px-4 py-7 text-center transition hover:border-brand"
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Pratinjau bukti bayar"
                      className="max-h-52 rounded-xl object-contain shadow-soft"
                    />
                  ) : (
                    <>
                      <Icon name="upload" className="h-7 w-7 text-brand" />
                      <span className="mt-2 text-sm font-bold text-ink">
                        Klik untuk pilih gambar bukti
                      </span>
                      <span className="mt-1 text-xs text-ink-soft">JPG / PNG · maks. 5 MB</span>
                    </>
                  )}
                  <input
                    id="bukti-file"
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    onChange={(event) => {
                      setFile(event.target.files?.[0] ?? null);
                      setUploadError(null);
                    }}
                  />
                </label>

                {file ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-cream px-3 py-2 text-xs">
                    <span className="truncate font-semibold text-ink">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="shrink-0 font-semibold text-coral"
                    >
                      Hapus
                    </button>
                  </div>
                ) : null}

                {order.buktiUploadedAt ? (
                  <p className="text-xs text-ink-soft">
                    Terakhir diunggah {formatDateTime(order.buktiUploadedAt)} WIB
                  </p>
                ) : null}

                {uploadError ? (
                  <Alert variant="error" title="Upload gagal">
                    {uploadError}
                  </Alert>
                ) : null}

                <Button type="submit" className="w-full" loading={uploading} disabled={!file || uploading}>
                  <Icon name="upload" className="h-4 w-4" />
                  {order.hasBukti ? 'Unggah Ulang Bukti' : 'Kirim Bukti Bayar'}
                </Button>
              </form>
            </Card>
          ) : null}

          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-mint-soft text-[#0f8a52]">
                <Icon name="phone" className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-extrabold text-ink">
                  Ada kendala? Hubungi admin
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Hubungi admin dengan menyebutkan kode pesanan <strong>{order.kodePesanan}</strong>{' '}
                  agar dibantu lebih cepat.
                </p>
                {waLink ? (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClasses('primary', 'md', 'mt-4')}
                  >
                    <Icon name="phone" className="h-4 w-4" />
                    Chat Admin via WhatsApp
                  </a>
                ) : (
                  <p className="mt-3 text-xs text-ink-soft">
                    Nomor WhatsApp admin belum diatur. Gunakan tombol WhatsApp di pojok kanan bawah
                    bila tersedia.
                  </p>
                )}
              </div>
            </div>
          </Card>

          {orderQuery.data && orderQuery.data.tickets.length > 0 ? (
            <p className="text-center text-xs text-ink-soft">
              Total {totalItemQty} item · {orderQuery.data.tickets.length} QR tiket sudah terbit
            </p>
          ) : null}
        </div>
      </div>
    </Container>
  );
}
