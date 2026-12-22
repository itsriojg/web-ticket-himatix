import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { formatRupiah } from '@/lib/format';
import { Card, Skeleton } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Icon } from '@/components/Icon';
import type { Acara, JenisTiket } from '@/types/exporia';

function toLocalInput(iso: string | null): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function fromLocalInput(value: string): string | null {
  if (!value) {
    return null;
  }
  return new Date(value).toISOString();
}

function TicketEditor({ ticket }: { ticket: JenisTiket }) {
  const queryClient = useQueryClient();
  const [nama, setNama] = useState(ticket.nama);
  const [deskripsi, setDeskripsi] = useState(ticket.deskripsi ?? '');
  const [harga, setHarga] = useState(String(ticket.harga));
  const [kuota, setKuota] = useState(ticket.kuota == null ? '' : String(ticket.kuota));
  const [aktif, setAktif] = useState(ticket.aktif);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNama(ticket.nama);
    setDeskripsi(ticket.deskripsi ?? '');
    setHarga(String(ticket.harga));
    setKuota(ticket.kuota == null ? '' : String(ticket.kuota));
    setAktif(ticket.aktif);
  }, [ticket]);

  const isFutsal = ticket.kode === 'futsal';

  const mutation = useMutation({
    mutationFn: () =>
      api.patch<JenisTiket>(`/admin/jenis-tiket/${ticket.id}`, {
        nama: nama.trim(),
        deskripsi: deskripsi.trim() || null,
        harga: Number(harga),
        kuota: isFutsal ? Number(kuota) : kuota.trim() ? Number(kuota) : null,
        aktif,
      }),
    onSuccess: () => {
      setError(null);
      setMessage('Perubahan tiket tersimpan.');
      void queryClient.invalidateQueries({ queryKey: ['admin-jenis-tiket'] });
      void queryClient.invalidateQueries({ queryKey: ['acara'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (mutationError) => {
      setMessage(null);
      setError(getErrorMessage(mutationError));
    },
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    mutation.mutate();
  }

  return (
    <Card className="p-5">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-brand">{ticket.kode}</p>
            <h3 className="mt-1 font-display text-lg font-extrabold text-ink">{ticket.nama}</h3>
            {isFutsal ? (
              <p className="mt-1 text-xs text-ink-soft">
                Terpakai {ticket.terpakai ?? 0} dari kuota {ticket.kuota ?? 8} tim ·{' '}
                {formatRupiah(ticket.harga)}/tim
              </p>
            ) : ticket.paketIsi.length > 0 ? (
              <p className="mt-1 text-xs text-ink-soft">
                Paket {ticket.paketIsi.map((item) => item.namaSesi).join(' + ')}
              </p>
            ) : null}
          </div>
          <Badge variant={aktif ? 'mint' : 'coral'}>{aktif ? 'Aktif' : 'Nonaktif'}</Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Input
            label="Nama Tiket"
            required
            value={nama}
            onChange={(event) => setNama(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Harga (Rp)"
              type="number"
              min={0}
              required
              value={harga}
              onChange={(event) => setHarga(event.target.value)}
            />
            <Input
              label={isFutsal ? 'Kuota Tim' : 'Kuota (opsional)'}
              type="number"
              min={1}
              required={isFutsal}
              value={kuota}
              onChange={(event) => setKuota(event.target.value)}
              placeholder={isFutsal ? '8' : 'Tanpa batas'}
            />
          </div>
        </div>

        <Textarea
          label="Deskripsi"
          rows={2}
          value={deskripsi}
          onChange={(event) => setDeskripsi(event.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={aktif}
              onChange={(event) => setAktif(event.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            {isFutsal ? 'Pendaftaran futsal dibuka' : 'Tiket dijual'}
          </label>
          <Button type="submit" size="sm" loading={mutation.isPending}>
            <Icon name="check" className="h-4 w-4" />
            Simpan Tiket
          </Button>
        </div>

        {message ? <Alert variant="success">{message}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
      </form>
    </Card>
  );
}

function AcaraSettings({ acara }: { acara: Acara }) {
  const queryClient = useQueryClient();
  const [nama, setNama] = useState(acara.nama);
  const [lokasi, setLokasi] = useState(acara.lokasi);
  const [alamat, setAlamat] = useState(acara.alamat ?? '');
  const [deskripsi, setDeskripsi] = useState(acara.deskripsi);
  const [expiryHours, setExpiryHours] = useState(String(acara.expiryHours));
  const [whatsappAdmin, setWhatsappAdmin] = useState(acara.whatsappAdmin ?? '');
  const [qrisNama, setQrisNama] = useState(acara.qrisNama ?? '');
  const [aktif, setAktif] = useState(acara.aktif);
  const [bukaAt, setBukaAt] = useState(toLocalInput(acara.penjualanBukaAt));
  const [tutupAt, setTutupAt] = useState(toLocalInput(acara.penjualanTutupAt));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [qrisMessage, setQrisMessage] = useState<string | null>(null);
  const [qrisError, setQrisError] = useState<string | null>(null);

  useEffect(() => {
    setNama(acara.nama);
    setLokasi(acara.lokasi);
    setAlamat(acara.alamat ?? '');
    setDeskripsi(acara.deskripsi);
    setExpiryHours(String(acara.expiryHours));
    setWhatsappAdmin(acara.whatsappAdmin ?? '');
    setQrisNama(acara.qrisNama ?? '');
    setAktif(acara.aktif);
    setBukaAt(toLocalInput(acara.penjualanBukaAt));
    setTutupAt(toLocalInput(acara.penjualanTutupAt));
  }, [acara]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.patch<Acara>('/admin/acara', {
        nama: nama.trim(),
        lokasi: lokasi.trim(),
        alamat: alamat.trim() || null,
        deskripsi: deskripsi.trim(),
        expiryHours: Number(expiryHours),
        whatsappAdmin: whatsappAdmin.trim() ? whatsappAdmin.trim() : null,
        qrisNama: qrisNama.trim() || null,
        aktif,
        penjualanBukaAt: fromLocalInput(bukaAt),
        penjualanTutupAt: fromLocalInput(tutupAt),
      }),
    onSuccess: () => {
      setError(null);
      setMessage('Pengaturan acara tersimpan.');
      void queryClient.invalidateQueries({ queryKey: ['admin-acara'] });
      void queryClient.invalidateQueries({ queryKey: ['acara'] });
    },
    onError: (mutationError) => {
      setMessage(null);
      setError(getErrorMessage(mutationError));
    },
  });

  const qrisMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.upload<Acara>('/admin/acara/qris', formData);
    },
    onSuccess: () => {
      setQrisError(null);
      setQrisMessage('Gambar QRIS berhasil diperbarui.');
      setQrisFile(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-acara'] });
      void queryClient.invalidateQueries({ queryKey: ['acara'] });
    },
    onError: (mutationError) => {
      setQrisMessage(null);
      setQrisError(getErrorMessage(mutationError));
    },
  });

  const statusLabel =
    acara.penjualanStatus === 'aktif'
      ? 'Penjualan sedang dibuka'
      : acara.penjualanStatus === 'belum_dibuka'
        ? 'Penjualan belum dibuka'
        : 'Penjualan ditutup';

  return (
    <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-ink">Pengaturan Acara</h2>
            <p className="mt-1 text-xs text-ink-soft">{statusLabel}</p>
          </div>
          <Badge variant={acara.penjualanStatus === 'aktif' ? 'mint' : 'coral'}>
            {statusLabel}
          </Badge>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setMessage(null);
            setError(null);
            saveMutation.mutate();
          }}
          className="mt-4 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nama Acara" required value={nama} onChange={(e) => setNama(e.target.value)} />
            <Input label="Lokasi" required value={lokasi} onChange={(e) => setLokasi(e.target.value)} />
          </div>
          <Input label="Alamat" value={alamat} onChange={(e) => setAlamat(e.target.value)} />
          <Textarea
            label="Deskripsi Acara"
            rows={4}
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Batas Expiry (jam)"
              type="number"
              min={1}
              max={168}
              required
              value={expiryHours}
              onChange={(e) => setExpiryHours(e.target.value)}
              hint="Pending tanpa bukti"
            />
            <Input
              label="Nomor WhatsApp Admin"
              value={whatsappAdmin}
              onChange={(e) => setWhatsappAdmin(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="6281234567890"
              hint="Format 62..., tanpa +"
            />
            <Input
              label="Nama Pemilik QRIS"
              value={qrisNama}
              onChange={(e) => setQrisNama(e.target.value)}
              placeholder="Bendahara Exporia"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Penjualan Dibuka (opsional)"
              type="datetime-local"
              value={bukaAt}
              onChange={(e) => setBukaAt(e.target.value)}
            />
            <Input
              label="Penjualan Ditutup (opsional)"
              type="datetime-local"
              value={tutupAt}
              onChange={(e) => setTutupAt(e.target.value)}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={aktif}
              onChange={(e) => setAktif(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            Buka penjualan tiket (nonaktifkan untuk menutup semua penjualan)
          </label>

          {message ? <Alert variant="success">{message}</Alert> : null}
          {error ? <Alert variant="error">{error}</Alert> : null}

          <Button type="submit" loading={saveMutation.isPending}>
            <Icon name="check" className="h-4 w-4" />
            Simpan Pengaturan Acara
          </Button>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-lg font-extrabold text-ink">QRIS Pembayaran</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Gambar QRIS statis ditampilkan di halaman pembayaran pembeli. Format JPG/PNG maksimal 2 MB.
          File tidak dapat diakses publik secara langsung, hanya melalui endpoint gambar QRIS.
        </p>

        <div className="mt-4 flex min-h-56 items-center justify-center rounded-2xl border border-ink/10 bg-cream p-4">
          {acara.qrisImageUrl ? (
            <img
              src={`${api.assetUrl(acara.qrisImageUrl)}?v=${encodeURIComponent(acara.diperbaruiPada)}`}
              alt="QRIS Exporia"
              className="max-h-72 rounded-xl bg-white object-contain p-2 shadow-soft"
            />
          ) : (
            <div className="text-center text-sm text-ink-soft">
              <Icon name="qr" className="mx-auto mb-2 h-10 w-10 text-ink/20" />
              QRIS belum diunggah
            </div>
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setQrisMessage(null);
            setQrisError(null);
            if (!qrisFile) {
              setQrisError('Pilih file gambar QRIS terlebih dahulu.');
              return;
            }
            qrisMutation.mutate(qrisFile);
          }}
          className="mt-4 space-y-3"
        >
          <label className="block text-sm font-semibold text-ink" htmlFor="qris-file">
            Ganti Gambar QRIS
          </label>
          <input
            id="qris-file"
            type="file"
            accept="image/jpeg,image/png"
            onChange={(event) => setQrisFile(event.target.files?.[0] ?? null)}
            className="block w-full rounded-xl border-2 border-ink/10 bg-white px-3 py-2.5 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-brand"
          />
          {qrisMessage ? <Alert variant="success">{qrisMessage}</Alert> : null}
          {qrisError ? <Alert variant="error">{qrisError}</Alert> : null}
          <Button type="submit" loading={qrisMutation.isPending} disabled={!qrisFile}>
            <Icon name="upload" className="h-4 w-4" />
            Unggah QRIS
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function AdminTiketAcaraPage() {
  const acaraQuery = useQuery({
    queryKey: ['admin-acara'],
    queryFn: () => api.get<Acara>('/admin/acara'),
  });
  const ticketsQuery = useQuery({
    queryKey: ['admin-jenis-tiket'],
    queryFn: () => api.get<JenisTiket[]>('/admin/jenis-tiket'),
  });

  if (acaraQuery.isLoading || ticketsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (acaraQuery.isError || !acaraQuery.data) {
    return <Card className="p-6 text-sm text-coral">Gagal memuat data acara.</Card>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Tiket &amp; Acara</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
          Kelola Harga, Kuota, dan Acara
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Perubahan harga hanya berlaku untuk pesanan baru. Kuota futsal tidak bisa diturunkan di
          bawah jumlah tim aktif.
        </p>
      </div>

      <AcaraSettings acara={acaraQuery.data} />

      <div>
        <h2 className="font-display text-xl font-extrabold text-ink">Jenis Tiket</h2>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          {(ticketsQuery.data ?? []).map((ticket) => (
            <TicketEditor key={ticket.id} ticket={ticket} />
          ))}
        </div>
      </div>
    </div>
  );
}
