import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { Card, Skeleton } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusBadge } from '@/components/StatusBadge';
import { Icon } from '@/components/Icon';
import type { AdminOrderListItem, StatusPesanan } from '@/types/exporia';

const statusOptions: Array<{ value: '' | StatusPesanan; label: string }> = [
  { value: '', label: 'Semua Status' },
  { value: 'pending', label: 'Pending' },
  { value: 'perlu_dicek', label: 'Perlu Dicek' },
  { value: 'paid', label: 'Lunas' },
  { value: 'expired', label: 'Kedaluwarsa' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

export function AdminOrdersPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | StatusPesanan>('');
  const [semua, setSemua] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', { page, status, search, semua }],
    queryFn: () =>
      api.getWithMeta<AdminOrderListItem[]>('/admin/pesanan', {
        page,
        perPage: 20,
        status: status || undefined,
        q: search || undefined,
        semua: semua ? 'true' : 'false',
      }),
  });

  const items = ordersQuery.data?.data ?? [];
  const meta = ordersQuery.data?.meta;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Pesanan</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Verifikasi Pesanan
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Default hanya menampilkan pesanan dengan bukti bayar yang sudah diunggah.
          </p>
        </div>
        <Button variant="outline" onClick={() => void ordersQuery.refetch()}>
          <Icon name="refresh" className="h-4 w-4" />
          Muat Ulang
        </Button>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
          <Input
            label="Cari nama, NIM, kode pesanan, atau tim"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Contoh NIM atau EXP-ABC123"
            icon="search"
          />
          <div className="space-y-1.5">
            <label htmlFor="filter-status" className="block text-sm font-semibold text-ink">
              Filter Status
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as '' | StatusPesanan);
                setPage(1);
              }}
              className="h-11 w-full rounded-xl border-2 border-ink/10 bg-white px-3 text-sm font-medium text-ink focus:border-brand focus:outline-none"
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <label className="flex h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-ink/10 bg-cream px-3 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={semua}
              onChange={(event) => {
                setSemua(event.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 accent-brand"
            />
            Tampilkan semua
          </label>
        </div>
        {meta ? (
          <p className="mt-3 text-xs text-ink-soft">
            Menampilkan {items.length} dari {meta.total} pesanan · Halaman {meta.page} dari{' '}
            {Math.max(meta.totalPages, 1)}
          </p>
        ) : null}
      </Card>

      {ordersQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : ordersQuery.isError ? (
        <Card className="p-6 text-sm text-coral">Gagal memuat daftar pesanan.</Card>
      ) : items.length === 0 ? (
        <Card className="p-10 text-center">
          <Icon name="ticket" className="mx-auto h-10 w-10 text-ink/15" />
          <p className="mt-3 font-display text-lg font-bold text-ink">Tidak ada pesanan</p>
          <p className="mt-1 text-sm text-ink-soft">
            Coba ubah filter atau aktifkan &ldquo;Tampilkan semua&rdquo; untuk melihat pesanan tanpa
            bukti bayar.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-cream text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kode &amp; Waktu</th>
                  <th className="px-4 py-3 font-semibold">Pembeli</th>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Bukti</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {items.map((item) => (
                  <tr key={item.id} className="align-top transition hover:bg-cream/60">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-ink">{item.kodePesanan}</p>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {formatDateTime(item.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-ink">{item.nama}</p>
                      <p className="text-xs text-ink-soft">
                        {item.nim} · {item.prodi}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-soft">
                      <p className="font-semibold text-ink">{item.items.map((i) => i.nama).join(', ')}</p>
                      {item.namaTim ? (
                        <p className="mt-0.5">Tim {item.namaTim}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-ink">
                      {formatRupiah(item.totalNominal)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-soft">
                      {item.hasBukti ? (
                        <>
                          <span className="font-semibold text-[#0f8a52]">Ada</span>
                          <br />
                          {item.buktiUploadedAt ? formatDateTime(item.buktiUploadedAt) : ''}
                        </>
                      ) : (
                        <span className="text-ink-soft">Belum upload</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/admin/pesanan/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-dark transition hover:bg-brand hover:text-white"
                      >
                        Detail
                        <Icon name="chevron-right" className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <Icon name="chevron-left" className="h-4 w-4" />
            Sebelumnya
          </Button>
          <span className="text-xs font-semibold text-ink-soft">
            {page} / {meta.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((value) => value + 1)}
          >
            Berikutnya
            <Icon name="chevron-right" className="h-4 w-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
