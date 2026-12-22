import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { Card, Skeleton } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatusBadge } from '@/components/StatusBadge';
import { buttonClasses } from '@/components/ui/Button';
import { Icon } from '@/components/Icon';
import type { AdminOverview, AdminOrderListItem } from '@/types/exporia';

export function AdminOverviewPage() {
  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => api.get<AdminOverview>('/admin/overview'),
  });
  const recentQuery = useQuery({
    queryKey: ['admin-recent-orders'],
    queryFn: () =>
      api.get<AdminOrderListItem[]>('/admin/pesanan', { page: 1, perPage: 5 }),
  });

  if (overviewQuery.isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <Skeleton key={item} className="h-32" />
        ))}
      </div>
    );
  }

  const overview = overviewQuery.data;
  if (!overview) {
    return (
      <Card className="p-6 text-sm text-ink-soft">Gagal memuat ringkasan dashboard.</Card>
    );
  }

  const stats = [
    {
      label: 'Perlu Verifikasi',
      value: String(overview.pesanan.menungguVerifikasi),
      hint: `${overview.pesanan.perluDicek} ditandai perlu dicek`,
      icon: 'clock' as const,
      color: 'bg-sunny-soft text-[#a87a00]',
    },
    {
      label: 'Pesanan Lunas',
      value: String(overview.pesanan.paid),
      hint: `Pendapatan ${formatRupiah(overview.pendapatan)}`,
      icon: 'check' as const,
      color: 'bg-mint-soft text-[#0f8a52]',
    },
    {
      label: 'Tim Futsal',
      value: `${overview.futsal.terpakai}/${overview.futsal.kuota}`,
      hint: 'Slot terpakai dari kuota',
      icon: 'trophy' as const,
      color: 'bg-brand-soft text-brand',
    },
    {
      label: 'Tiket Hadir',
      value: `${overview.tiket.used}/${overview.tiket.active + overview.tiket.used}`,
      hint: `${overview.tiket.active} aktif · ${overview.tiket.void} void`,
      icon: 'qr' as const,
      color: 'bg-sky-soft text-[#1d73c4]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Ringkasan</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Dashboard Exporia HIMATIF 2027
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Pantau pesanan masuk, verifikasi bukti bayar, dan kehadiran peserta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/pesanan" className={buttonClasses('primary', 'md')}>
            <Icon name="ticket" className="h-4 w-4" />
            Verifikasi Pesanan
          </Link>
          <Link to="/admin/scan" className={buttonClasses('outline', 'md')}>
            <Icon name="qr" className="h-4 w-4" />
            Scan QR
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  {stat.label}
                </p>
                <p className="mt-2 font-display text-3xl font-extrabold text-ink">{stat.value}</p>
                <p className="mt-1 text-xs text-ink-soft">{stat.hint}</p>
              </div>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${stat.color}`}>
                <Icon name={stat.icon} className="h-5 w-5" />
              </span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-ink/5 px-5 py-4">
            <h2 className="font-display text-lg font-extrabold text-ink">Pesanan Terbaru</h2>
            <Link to="/admin/pesanan" className="text-xs font-bold text-brand hover:underline">
              Lihat semua
            </Link>
          </div>
          {recentQuery.isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : (recentQuery.data ?? []).length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-soft">
              Belum ada pesanan dengan bukti bayar.
            </p>
          ) : (
            <ul className="divide-y divide-ink/5">
              {(recentQuery.data ?? []).map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/admin/pesanan/${item.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-cream"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink">{item.kodePesanan}</p>
                      <p className="truncate text-xs text-ink-soft">
                        {item.nama} · {item.nim}
                        {item.namaTim ? ` · ${item.namaTim}` : ''}
                      </p>
                      <p className="text-[11px] text-ink-soft">
                        {item.buktiUploadedAt ? formatDateTime(item.buktiUploadedAt) : '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink">
                        {formatRupiah(item.totalNominal)}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Status Pesanan</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {[
              ['Pending', overview.pesanan.pending, 'sunny'],
              ['Perlu Dicek', overview.pesanan.perluDicek, 'sky'],
              ['Lunas', overview.pesanan.paid, 'mint'],
              ['Kedaluwarsa', overview.pesanan.expired, 'neutral'],
              ['Dibatalkan', overview.pesanan.cancelled, 'coral'],
            ].map(([label, value, variant]) => (
              <li key={String(label)} className="flex items-center justify-between gap-3">
                <Badge variant={variant as 'sunny' | 'sky' | 'mint' | 'neutral' | 'coral'}>
                  {label}
                </Badge>
                <span className="font-display text-lg font-extrabold text-ink">{value}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 rounded-2xl bg-cream p-4 text-xs leading-relaxed text-ink-soft">
            Daftar pesanan admin secara default hanya menampilkan pesanan yang sudah mengunggah bukti
            bayar. Gunakan filter <strong>Tampilkan semua</strong> untuk melihat semua pesanan.
          </div>
        </Card>
      </div>
    </div>
  );
}
