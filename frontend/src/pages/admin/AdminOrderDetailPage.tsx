import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { Card, EmptyState, Skeleton } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { StatusBadge } from '@/components/StatusBadge';
import { Icon } from '@/components/Icon';
import { SESI_LABEL, STATUS_LABEL, type AdminOrderDetail, type StatusPesanan } from '@/types/exporia';

function nextStatuses(status: StatusPesanan): StatusPesanan[] {
  if (status === 'pending') return ['perlu_dicek', 'paid', 'cancelled'];
  if (status === 'perlu_dicek') return ['paid', 'cancelled'];
  if (status === 'paid') return ['cancelled'];
  return [];
}

export function AdminOrderDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [nextStatus, setNextStatus] = useState<StatusPesanan | ''>('');
  const [catatan, setCatatan] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin-order', id],
    queryFn: () => api.get<AdminOrderDetail>(`/admin/pesanan/${id}`),
    enabled: Boolean(id),
  });
  const detail = detailQuery.data;

  const proofQuery = useQuery({
    queryKey: ['admin-bukti', id, detail?.buktiUploadedAt],
    queryFn: () => api.getBlob(`/admin/pesanan/${id}/bukti`),
    enabled: Boolean(id && detail?.hasBukti),
    retry: false,
  });

  const [proofUrl, setProofUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!proofQuery.data) {
      setProofUrl(null);
      return;
    }
    const url = URL.createObjectURL(proofQuery.data);
    setProofUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [proofQuery.data]);

  const options = useMemo(() => (detail ? nextStatuses(detail.status) : []), [detail]);

  useEffect(() => {
    if (detail) {
      setNextStatus(nextStatuses(detail.status)[0] ?? '');
      setCatatan(detail.catatanAdmin ?? '');
    }
  }, [detail]);

  const mutation = useMutation({
    mutationFn: (payload: { status: StatusPesanan; catatan: string | null }) =>
      api.patch<AdminOrderDetail>(`/admin/pesanan/${id}/status`, payload),
    onSuccess: (updated) => {
      setError(null);
      setMessage(`Status pesanan berhasil diubah menjadi ${STATUS_LABEL[updated.status]}.`);
      queryClient.setQueryData(['admin-order', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-recent-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-futsal'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-offline'] });
    },
    onError: (mutationError) => {
      setMessage(null);
      setError(getErrorMessage(mutationError));
    },
  });

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-52" />
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <Skeleton className="h-[420px]" />
          <Skeleton className="h-[420px]" />
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <EmptyState
        icon="alert"
        title="Pesanan tidak ditemukan"
        description={getErrorMessage(detailQuery.error)}
        action={
          <Link to="/admin/pesanan" className={buttonClasses('primary', 'md')}>
            Kembali ke daftar pesanan
          </Link>
        }
      />
    );
  }

  function submitStatus(event: React.FormEvent) {
    event.preventDefault();
    if (!nextStatus) {
      return;
    }
    setError(null);
    setMessage(null);
    mutation.mutate({ status: nextStatus, catatan: catatan.trim() ? catatan.trim() : null });
  }

  // Klik langsung tombol status cepat
  function quickUpdate(status: StatusPesanan) {
    setError(null);
    setMessage(null);
    setNextStatus(status);
    mutation.mutate({ status, catatan: catatan.trim() ? catatan.trim() : null });
  }

  const paidDisabled = !detail.hasBukti;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/pesanan" className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline">
            <Icon name="arrow-left" className="h-3.5 w-3.5" />
            Kembali ke pesanan
          </Link>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            {detail.kodePesanan}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Dibuat {formatDateTime(detail.createdAt)} WIB
          </p>
        </div>
        <StatusBadge status={detail.status} />
      </div>

      {message ? <Alert variant="success" title="Berhasil">{message}</Alert> : null}
      {error ? <Alert variant="error" title="Gagal mengubah status">{error}</Alert> : null}

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Data Pembeli</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-soft">Nama</dt>
                <dd className="font-semibold text-ink">{detail.nama}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">NIM</dt>
                <dd className="font-semibold text-ink">{detail.nim}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Program studi</dt>
                <dd className="font-semibold text-ink">{detail.prodi}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Asal kampus</dt>
                <dd className="font-semibold text-ink">{detail.asalKampus || '-'}</dd>
              </div>
            </dl>

            <div className="mt-5 border-t border-ink/5 pt-4">
              <h3 className="text-sm font-bold text-ink">Rincian Tiket</h3>
              <ul className="mt-3 space-y-2.5">
                {detail.items.map((item) => (
                  <li key={item.jenisTiketId} className="flex justify-between gap-3 text-sm">
                    <span className="text-ink-soft">
                      {item.nama} × {item.qty}
                    </span>
                    <span className="font-semibold text-ink">{formatRupiah(item.subtotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 space-y-1.5 rounded-2xl bg-cream p-4 text-sm">
                <p className="flex justify-between">
                  <span className="text-ink-soft">Nominal</span>
                  <span className="font-semibold text-ink">{formatRupiah(detail.nominal)}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-ink-soft">Kode unik</span>
                  <span className="font-semibold text-ink">+{detail.kodeUnik}</span>
                </p>
                <p className="flex justify-between border-t border-ink/10 pt-2 font-display text-lg font-extrabold">
                  <span>Total</span>
                  <span className="text-brand">{formatRupiah(detail.totalNominal)}</span>
                </p>
              </div>
            </div>

            {detail.futsal ? (
              <div className="mt-5 border-t border-ink/5 pt-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-extrabold text-ink">
                    Tim Futsal {detail.futsal.namaTim}
                  </h3>
                  <Badge variant="sunny">{detail.futsal.anggota.filter((a) => a.aktif).length} aktif</Badge>
                </div>
                <ul className="mt-3 space-y-2">
                  {detail.futsal.anggota.map((member, index) => (
                    <li
                      key={member.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                        member.aktif ? 'border-ink/10 bg-white' : 'border-ink/5 bg-ink/5 opacity-70'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {index + 1}. {member.nama}{' '}
                          {member.peran === 'kapten' ? <Badge variant="brand">Kapten</Badge> : null}
                        </p>
                        <p className="text-ink-soft">
                          {member.nim} · {member.prodi}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!member.aktif ? <Badge variant="coral">Nonaktif</Badge> : null}
                        {member.tiket ? (
                          <Badge
                            variant={
                              member.tiket.status === 'used'
                                ? 'mint'
                                : member.tiket.status === 'void'
                                  ? 'coral'
                                  : 'sky'
                            }
                          >
                            Tiket {member.tiket.status}
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Belum ada QR</Badge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/admin/futsal"
                  className={buttonClasses('outline', 'sm', 'mt-4')}
                >
                  <Icon name="trophy" className="h-4 w-4" />
                  Kelola / Ganti Pemain
                </Link>
              </div>
            ) : null}
          </Card>

          {detail.tickets.length > 0 ? (
            <Card className="p-5">
              <h2 className="font-display text-lg font-extrabold text-ink">
                Tiket Terbit ({detail.tickets.length})
              </h2>
              <ul className="mt-3 space-y-2">
                {detail.tickets.map((ticket) => (
                  <li
                    key={ticket.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/10 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-ink">
                        {SESI_LABEL[ticket.sesi] ?? ticket.sesi}
                        {ticket.anggota ? ` · ${ticket.anggota.nama}` : ''}
                      </p>
                      <p className="text-ink-soft">
                        {ticket.scannedAt
                          ? `Scan ${formatDateTime(ticket.scannedAt)}`
                          : 'Belum dipindai'}
                      </p>
                    </div>
                    <Badge
                      variant={
                        ticket.status === 'used'
                          ? 'mint'
                          : ticket.status === 'void'
                            ? 'coral'
                            : 'sky'
                      }
                    >
                      {ticket.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Riwayat Status</h2>
            <ol className="mt-4 space-y-3 border-l-2 border-ink/10 pl-4">
              {detail.riwayat.map((log) => (
                <li key={log.id} className="relative text-xs">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand" />
                  <p className="font-semibold text-ink">
                    {log.dariStatus ? `${STATUS_LABEL[log.dariStatus as StatusPesanan] ?? log.dariStatus} menjadi ` : ''}
                    {STATUS_LABEL[log.keStatus as StatusPesanan] ?? log.keStatus}
                  </p>
                  <p className="mt-0.5 text-ink-soft">
                    {formatDateTime(log.createdAt)} WIB · {log.adminNama ?? 'Sistem'}
                  </p>
                  {log.catatan ? <p className="mt-1 text-ink">{log.catatan}</p> : null}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-ink">Bukti Bayar</h2>
              {detail.hasBukti ? <Badge variant="mint">Terunggah</Badge> : <Badge variant="neutral">Belum ada</Badge>}
            </div>
            {!detail.hasBukti ? (
              <p className="mt-3 rounded-2xl border border-dashed border-ink/15 px-4 py-8 text-center text-sm text-ink-soft">
                Pembeli belum mengunggah bukti bayar. Pesanan tanpa bukti akan kedaluwarsa otomatis.
              </p>
            ) : proofQuery.isLoading ? (
              <Skeleton className="mt-4 h-64" />
            ) : proofQuery.isError ? (
              <Alert variant="error" title="Gagal memuat bukti" className="mt-4">
                {getErrorMessage(proofQuery.error)}
              </Alert>
            ) : proofUrl ? (
              <div className="mt-4">
                <a href={proofUrl} target="_blank" rel="noreferrer" title="Buka gambar ukuran penuh">
                  <img
                    src={proofUrl}
                    alt={`Bukti bayar ${detail.kodePesanan}`}
                    className="max-h-[420px] w-full rounded-2xl border border-ink/10 bg-cream object-contain p-2"
                  />
                </a>
                <p className="mt-2 text-xs text-ink-soft">
                  Diunggah {detail.buktiUploadedAt ? formatDateTime(detail.buktiUploadedAt) : '-'} WIB.
                  Klik gambar untuk membuka ukuran penuh.
                </p>
              </div>
            ) : null}
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Ubah Status Pesanan</h2>

            {options.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">
                Status pesanan <strong>{STATUS_LABEL[detail.status]}</strong> tidak memiliki aksi
                lanjutan.
              </p>
            ) : (
              <form onSubmit={submitStatus} className="mt-4 space-y-4">
                {detail.status === 'pending' && detail.hasBukti ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button
                      type="button"
                      onClick={() => quickUpdate('paid')}
                      loading={mutation.isPending}
                      className="w-full"
                    >
                      <Icon name="check" className="h-4 w-4" />
                      Tandai Lunas &amp; Terbitkan QR
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => quickUpdate('perlu_dicek')}
                      loading={mutation.isPending}
                      className="w-full"
                    >
                      Perlu Dicek
                    </Button>
                  </div>
                ) : null}

                {detail.status === 'perlu_dicek' ? (
                  <Button
                    type="button"
                    onClick={() => quickUpdate('paid')}
                    loading={mutation.isPending}
                    className="w-full"
                  >
                    <Icon name="check" className="h-4 w-4" />
                    Verifikasi &amp; Tandai Lunas
                  </Button>
                ) : null}

                {paidDisabled ? (
                  <Alert variant="warning">
                    Tombol <strong>Lunas</strong> nonaktif karena bukti bayar belum diunggah.
                  </Alert>
                ) : null}

                <div className="space-y-1.5">
                  <label htmlFor="next-status" className="text-sm font-semibold text-ink">
                    Atau pilih status lain
                  </label>
                  <select
                    id="next-status"
                    value={nextStatus}
                    onChange={(event) => setNextStatus(event.target.value as StatusPesanan)}
                    className="h-11 w-full rounded-xl border-2 border-ink/10 bg-white px-3 text-sm font-medium focus:border-brand focus:outline-none"
                  >
                    {options.map((option) => (
                      <option
                        key={option}
                        value={option}
                        disabled={option === 'paid' && paidDisabled}
                      >
                        {STATUS_LABEL[option]}
                        {option === 'paid' && paidDisabled ? ' (butuh bukti)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="catatan" className="text-sm font-semibold text-ink">
                    Catatan admin (opsional)
                  </label>
                  <textarea
                    id="catatan"
                    rows={3}
                    value={catatan}
                    onChange={(event) => setCatatan(event.target.value)}
                    placeholder="Contoh nominal transfer sesuai atau salah kirim"
                    className="w-full rounded-xl border-2 border-ink/10 bg-white px-4 py-3 text-sm focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15"
                  />
                </div>

                <Button
                  type="submit"
                  variant="outline"
                  className="w-full"
                  loading={mutation.isPending}
                  disabled={!nextStatus || (nextStatus === 'paid' && paidDisabled)}
                >
                  Simpan Perubahan Status
                </Button>
                <p className="text-xs leading-relaxed text-ink-soft">
                  Identitas admin yang mengubah status ({detail.riwayat.length > 0 ? 'tercatat' : ''})
                  otomatis disimpan pada riwayat. Pembatalan pesanan Lunas akan membuat semua QR
                  menjadi void.
                </p>
              </form>
            )}
          </Card>

          {detail.riwayat.length > 0 ? (
            <Card className="p-5 text-xs text-ink-soft">
              Terakhir diperbarui {formatDateTime(detail.updatedAt)} WIB
              {detail.paidAt ? ` · Lunas pada ${formatDateTime(detail.paidAt)} WIB` : ''}
              {detail.catatanAdmin ? (
                <p className="mt-2 text-ink">
                  <strong>Catatan terakhir</strong> {detail.catatanAdmin}
                </p>
              ) : null}
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
