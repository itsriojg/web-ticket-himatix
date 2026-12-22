import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { Card, Skeleton } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { TicketQr } from '@/components/TicketQr';
import { Icon } from '@/components/Icon';
import { SESI_LABEL, type OfflinePaidData } from '@/types/exporia';

export function AdminOfflinePage() {
  const query = useQuery({
    queryKey: ['admin-offline'],
    queryFn: () => api.get<OfflinePaidData>('/admin/offline-paid'),
  });
  const [copied, setCopied] = useState(false);

  const orders = query.data?.orders ?? [];
  const allCodes = orders.flatMap((order) =>
    order.tickets.map((ticket) => `${order.kodePesanan}\t${ticket.sesi}\t${ticket.kodeQr}`),
  );

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(allCodes.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function downloadJson() {
    if (!query.data) {
      return;
    }
    const blob = new Blob([JSON.stringify(query.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `exporia-paid-offline-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Offline</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Daftar Kode Tiket Lunas
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Daftar pesanan berstatus Lunas beserta kode QR untuk cadangan saat scan offline. Jangan
            sebarkan daftar ini ke publik.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={copyAll} disabled={allCodes.length === 0}>
            <Icon name={copied ? 'check' : 'copy'} className="h-4 w-4" />
            {copied ? 'Tersalin!' : 'Salin Semua Kode'}
          </Button>
          <Button variant="outline" onClick={downloadJson} disabled={!query.data}>
            <Icon name="download" className="h-4 w-4" />
            Unduh JSON
          </Button>
          <Button onClick={() => window.print()}>
            <Icon name="print" className="h-4 w-4" />
            Cetak
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs text-ink-soft print:block">
        <Badge variant="mint">{orders.length} pesanan lunas</Badge>
        <Badge variant="brand">{allCodes.length} kode QR</Badge>
        {query.data ? (
          <span className="self-center">Dibuat {formatDateTime(query.data.generatedAt)} WIB</span>
        ) : null}
      </div>

      {query.isLoading ? (
        <Skeleton className="h-64" />
      ) : query.isError ? (
        <Card className="p-6 text-sm text-coral">Gagal memuat daftar kode offline.</Card>
      ) : orders.length === 0 ? (
        <Card className="p-10 text-center">
          <Icon name="download" className="mx-auto h-10 w-10 text-ink/15" />
          <p className="mt-3 font-display text-lg font-bold text-ink">Belum ada pesanan lunas</p>
          <p className="mt-1 text-sm text-ink-soft">
            Kode QR dari pesanan berstatus Lunas akan muncul di sini.
          </p>
        </Card>
      ) : (
        <div className="space-y-5 print:space-y-3">
          {orders.map((order) => (
            <Card key={order.kodePesanan} className="break-inside-avoid p-5 print:shadow-none">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-ink/5 pb-3">
                <div>
                  <p className="font-display text-lg font-extrabold text-ink">{order.kodePesanan}</p>
                  <p className="text-xs text-ink-soft">
                    {order.nama} · {order.nim} · {order.prodi}
                    {order.namaTim ? ` · Tim ${order.namaTim}` : ''}
                  </p>
                </div>
                <Badge variant="mint">Lunas</Badge>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 print:grid-cols-2">
                {order.tickets.map((ticket) => (
                  <div
                    key={ticket.kodeQr}
                    className="flex items-start gap-3 rounded-2xl border border-ink/10 bg-cream p-3"
                  >
                    <div className="shrink-0 rounded-xl bg-white p-1">
                      <TicketQr value={ticket.kodeQr} size={96} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="brand">{SESI_LABEL[ticket.sesi] ?? ticket.sesi}</Badge>
                        <Badge variant={ticket.status === 'used' ? 'mint' : 'sky'}>
                          {ticket.status === 'used' ? 'Terpakai' : 'Aktif'}
                        </Badge>
                      </div>
                      {ticket.anggotaNama ? (
                        <p className="mt-1.5 text-xs font-bold text-ink">{ticket.anggotaNama}</p>
                      ) : null}
                      {ticket.anggotaNim ? (
                        <p className="text-[11px] text-ink-soft">{ticket.anggotaNim}</p>
                      ) : null}
                      <code className="mt-2 block break-all rounded-lg bg-white px-2 py-1.5 text-[10px] leading-relaxed text-ink">
                        {ticket.kodeQr}
                      </code>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
