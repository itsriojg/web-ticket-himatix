import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAcara } from '@/hooks/useAcara';
import { api } from '@/lib/api';
import { getErrorMessage, isApiError } from '@/lib/errors';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { Container } from '@/components/ui/Container';
import { Card, EmptyState, Skeleton } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusBadge } from '@/components/StatusBadge';
import { TicketQr } from '@/components/TicketQr';
import { Icon } from '@/components/Icon';
import { buildWhatsAppLink } from '@/components/FloatingWhatsApp';
import { SESI_LABEL, type Pesanan } from '@/types/exporia';

function TicketCard({ ticket }: { ticket: Pesanan['tickets'][number] }) {
  if (!ticket.kodeQr) {
    return null;
  }
  const used = ticket.status === 'used';
  return (
    <Card className="overflow-hidden">
      <div className={`h-1.5 ${used ? 'bg-mint' : 'bg-brand'}`} />
      <div className="flex flex-col items-center p-5 text-center sm:flex-row sm:items-start sm:text-left">
        <div className="shrink-0 rounded-2xl border border-ink/10 bg-white p-2">
          <TicketQr value={ticket.kodeQr} size={176} />
        </div>
        <div className="mt-4 min-w-0 flex-1 sm:ml-5 sm:mt-0">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Badge variant={used ? 'mint' : 'brand'}>{SESI_LABEL[ticket.sesi] ?? ticket.sesi}</Badge>
            <Badge variant={used ? 'neutral' : 'sky'}>
              {used ? 'Sudah Scan' : 'Aktif'}
            </Badge>
          </div>
          <h3 className="mt-2 font-display text-lg font-extrabold text-ink">{ticket.jenisNama}</h3>
          {ticket.anggota ? (
            <div className="mt-2 rounded-xl bg-cream px-3 py-2 text-left text-xs">
              <p className="font-bold text-ink">{ticket.anggota.nama}</p>
              <p className="text-ink-soft">
                {ticket.anggota.nim} · {ticket.anggota.prodi}
              </p>
            </div>
          ) : null}
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            Tunjukkan QR ini ke petugas saat check-in. QR bersifat rahasia, acak, dan hanya bisa
            dipindai satu kali.
          </p>
          {used && ticket.scannedAt ? (
            <p className="mt-2 text-xs font-semibold text-[#0f8a52]">
              Dipindai pada {formatDateTime(ticket.scannedAt)} WIB
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

function OrderDetailView({
  order,
  token,
  onReset,
}: {
  order: Pesanan;
  token: string | null;
  onReset: () => void;
}) {
  const { data: acara } = useAcara();
  const waMessage = `Halo admin HIMATIX Exporia, saya butuh bantuan untuk pesanan ${order.kodePesanan}.`;
  const waLink = buildWhatsAppLink(acara?.whatsappAdmin, waMessage);
  const paymentLink = token ? `/bayar/${order.kodePesanan}?token=${encodeURIComponent(token)}` : null;

  return (
    <div className="mt-7 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="space-y-5">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Pesanan</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-ink">
                {order.kodePesanan}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {order.nama} · {order.nim} · {order.prodi}
              </p>
            </div>
            <StatusBadge status={order.status} />
          </div>

          <div className="mt-5 grid gap-3 border-t border-ink/5 pt-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-ink-soft">Total tagihan</p>
              <p className="font-display text-xl font-extrabold text-ink">
                {formatRupiah(order.totalNominal)}
              </p>
              <p className="text-xs text-ink-soft">
                Termasuk kode unik {order.kodeUnik}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-soft">Dibuat pada</p>
              <p className="font-semibold text-ink">{formatDateTime(order.createdAt)} WIB</p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {order.items.map((item) => (
              <div key={item.jenisTiketId} className="flex justify-between gap-3 text-sm">
                <span className="text-ink-soft">
                  {item.nama} × {item.qty}
                </span>
                <span className="font-semibold text-ink">{formatRupiah(item.subtotal)}</span>
              </div>
            ))}
          </div>

          {order.futsal ? (
            <div className="mt-4 rounded-2xl bg-cream p-4">
              <p className="text-sm font-bold text-ink">Tim Futsal {order.futsal.namaTim}</p>
              <ul className="mt-2 space-y-1 text-xs text-ink-soft">
                {order.futsal.anggota.map((member, index) => (
                  <li key={member.id}>
                    {index + 1}. {member.nama} · {member.nim} · {member.prodi}
                    {member.peran === 'kapten' ? ' (kapten)' : ''}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {order.catatanAdmin ? (
            <Alert variant="info" title="Catatan admin" className="mt-4">
              {order.catatanAdmin}
            </Alert>
          ) : null}
        </Card>

        {order.status === 'paid' ? (
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold text-ink">Tiket QR Kamu</h2>
              <Badge variant="mint" icon="check">
                {order.tickets.length} QR aktif/terpakai
              </Badge>
            </div>
            {order.tickets.length === 0 ? (
              <EmptyState
                icon="qr"
                title="Tiket belum tersedia"
                description="Hubungi admin untuk memeriksa penerbitan tiket pesanan ini."
              />
            ) : (
              <div className="grid gap-5">
                {order.tickets.map((ticket) => (
                  <TicketCard key={ticket.id} ticket={ticket} />
                ))}
              </div>
            )}
          </div>
        ) : order.status === 'pending' ? (
          <Alert variant="warning" title="Pembayaran belum diverifikasi">
            {order.hasBukti
              ? 'Bukti bayar sudah diunggah dan sedang menunggu verifikasi admin. Tiket QR akan muncul setelah status Lunas.'
              : 'Selesaikan pembayaran dan unggah bukti bayar. Tiket QR baru terbit setelah admin memverifikasi pembayaran.'}
            {paymentLink ? (
              <div className="mt-3">
                <Link to={paymentLink} className={buttonClasses('primary', 'md')}>
                  <Icon name="upload" className="h-4 w-4" />
                  Buka Halaman Pembayaran
                </Link>
              </div>
            ) : (
              <p className="mt-2 text-xs">
                Buka link unik yang kamu simpan setelah checkout untuk mengunggah bukti bayar.
              </p>
            )}
          </Alert>
        ) : order.status === 'expired' ? (
          <Alert variant="warning" title="Pesanan kedaluwarsa">
            Pesanan ini sudah melewati batas waktu pembayaran tanpa bukti bayar. Silakan buat
            pesanan baru.
            <div className="mt-3">
              <Link to="/#tiket" className={buttonClasses('primary', 'md')}>
                Buat Pesanan Baru
              </Link>
            </div>
          </Alert>
        ) : (
          <Alert variant="error" title="Pesanan dibatalkan">
            Pesanan ini telah dibatalkan. Hubungi admin bila ada pertanyaan.
          </Alert>
        )}
      </div>

      <div className="space-y-5">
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
                Sertakan kode pesanan <strong>{order.kodePesanan}</strong> saat menghubungi admin.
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
              ) : null}
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-base font-extrabold text-ink">Penting</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
            <li>Simpan link unik halaman ini untuk membuka kembali tiket kapan saja.</li>
            <li>Tiket Terusan memiliki dua QR, satu untuk Seminar Nasional, satu untuk Malam Puncak.</li>
            <li>Setiap QR hanya berlaku untuk sesinya sendiri dan hanya bisa di-scan satu kali.</li>
            <li>Jangan bagikan screenshot QR kepada orang lain.</li>
          </ul>
          <Button variant="outline" className="mt-4 w-full" onClick={onReset}>
            Cari Pesanan Lain
          </Button>
        </Card>
      </div>
    </div>
  );
}

export function TiketSayaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const token = searchParams.get('token');
  const { data: acara } = useAcara();

  const [kode, setKode] = useState('');
  const [nim, setNim] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [lookingUp, setLookingUp] = useState(false);
  const [lookedUpOrder, setLookedUpOrder] = useState<Pesanan | null>(null);

  const tokenQuery = useQuery({
    queryKey: ['tiket-saya', token],
    queryFn: () => api.get<Pesanan>(`/tiket-saya/${encodeURIComponent(token ?? '')}`),
    enabled: Boolean(token),
    retry: false,
    refetchInterval: (query) => (query.state.data?.status === 'paid' ? false : 20_000),
  });

  const order = token ? tokenQuery.data : lookedUpOrder;
  const waGeneral = useMemo(
    () =>
      buildWhatsAppLink(
        acara?.whatsappAdmin,
        'Halo admin HIMATIX Exporia, saya butuh bantuan terkait tiket saya.',
      ),
    [acara?.whatsappAdmin],
  );

  async function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    setLookupError(null);
    setFieldErrors({});
    setLookingUp(true);
    try {
      const result = await api.post<Pesanan>('/tiket-saya/lookup', { kodePesanan: kode, nim });
      setLookedUpOrder(result);
    } catch (error) {
      const details: Record<string, string> = {};
      if (isApiError(error)) {
        error.details.forEach((detail) => {
          if (detail.field) {
            details[detail.field] = detail.message;
          }
        });
      }
      setFieldErrors(details);
      setLookupError(getErrorMessage(error));
      setLookedUpOrder(null);
    } finally {
      setLookingUp(false);
    }
  }

  function resetLookup() {
    setLookedUpOrder(null);
    setLookupError(null);
    setFieldErrors({});
    if (token) {
      setSearchParams({});
    }
  }

  return (
    <Container className="py-10 sm:py-12">
      <div className="max-w-2xl">
        <Badge variant="brand" icon="qr">
          Tiket Elektronik
        </Badge>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-ink sm:text-4xl">
          Tiket Saya
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Buka lewat link unik yang kamu simpan, atau masukkan kode pesanan + NIM yang dipakai saat
          checkout.
        </p>
      </div>

      {token && tokenQuery.isLoading ? (
        <div className="mt-7 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <Skeleton className="h-[360px]" />
          <Skeleton className="h-[260px]" />
        </div>
      ) : null}

      {token && tokenQuery.isError ? (
        <Alert variant="error" title="Link Tiket Saya tidak valid" className="mt-6 max-w-3xl">
          {getErrorMessage(tokenQuery.error)} Kamu masih bisa mencari pesanan memakai kode pesanan
          dan NIM di bawah ini.
        </Alert>
      ) : null}

      {!order ? (
        <div className="mt-7 grid gap-6 lg:grid-cols-[1fr_0.8fr]">
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">Cari Pesanan</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Gunakan kode pesanan seperti EXP-ABC123 dan NIM pembeli.
            </p>
            <form onSubmit={handleLookup} className="mt-4 space-y-4">
              <Input
                label="Kode Pesanan"
                required
                value={kode}
                onChange={(event) => setKode(event.target.value.toUpperCase())}
                placeholder="EXP-XXXXXX"
                error={fieldErrors.kodePesanan}
                icon="search"
              />
              <Input
                label="NIM"
                required
                value={nim}
                onChange={(event) => setNim(event.target.value)}
                placeholder="NIM pembeli"
                error={fieldErrors.nim}
                icon="user"
              />
              {lookupError ? (
                <Alert variant="error" title="Pesanan tidak ditemukan">
                  {lookupError}
                </Alert>
              ) : null}
              <Button type="submit" size="lg" loading={lookingUp} className="w-full">
                Cek Pesanan
                <Icon name="arrow-right" className="h-5 w-5" />
              </Button>
            </form>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">Butuh bantuan?</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Pastikan kode pesanan dan NIM sama persis dengan yang diisi saat checkout. Jika lupa
              atau ada kendala, hubungi admin melalui WhatsApp.
            </p>
            {waGeneral ? (
              <a
                href={waGeneral}
                target="_blank"
                rel="noreferrer"
                className={buttonClasses('secondary', 'md', 'mt-4')}
              >
                <Icon name="phone" className="h-4 w-4" />
                Hubungi Admin
              </a>
            ) : null}
            <div className="mt-5 rounded-2xl bg-cream p-4 text-xs leading-relaxed text-ink-soft">
              <strong className="text-ink">Tidak perlu akun.</strong> Simpan atau salin link unik
              setelah membuat pesanan agar bisa langsung membuka Tiket Saya tanpa mengetik kode.
            </div>
          </Card>
        </div>
      ) : (
        <OrderDetailView order={order} token={token} onReset={resetLookup} />
      )}
    </Container>
  );
}
