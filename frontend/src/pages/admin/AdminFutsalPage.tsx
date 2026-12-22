import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { Card, Skeleton } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusBadge } from '@/components/StatusBadge';
import { Icon } from '@/components/Icon';
import type { AdminOverview, FutsalTeam, JenisTiket } from '@/types/exporia';

function TeamCard({ team }: { team: FutsalTeam }) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ nama: '', nim: '', prodi: '' });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (memberId: string) =>
      api.post<FutsalTeam>(`/admin/futsal/${team.id}/anggota/${memberId}/ganti`, {
        nama: form.nama,
        nim: form.nim,
        prodi: form.prodi,
      }),
    onSuccess: () => {
      setError(null);
      setSuccess('Pemain berhasil diganti. QR pemain lama dibatalkan dan QR baru diterbitkan.');
      setEditingId(null);
      setForm({ nama: '', nim: '', prodi: '' });
      void queryClient.invalidateQueries({ queryKey: ['admin-futsal'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-recent-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-offline'] });
    },
    onError: (mutationError) => {
      setSuccess(null);
      setError(getErrorMessage(mutationError));
    },
  });

  function startEdit(member: FutsalTeam['anggota'][number]) {
    setEditingId(member.id);
    setForm({ nama: '', nim: '', prodi: '' });
    setError(null);
    setSuccess(null);
  }

  function submit(event: React.FormEvent, memberId: string) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    mutation.mutate(memberId);
  }

  const activeCount = team.anggota.filter((member) => member.aktif).length;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-extrabold text-ink">{team.namaTim}</h2>
            <Badge variant="brand">{activeCount} pemain aktif</Badge>
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Kode pesanan{' '}
            <Link to={`/admin/pesanan/${team.pesananId}`} className="font-bold text-brand hover:underline">
              {team.kodePesanan}
            </Link>{' '}
            · Pembeli {team.namaPembeli} ({team.nimPembeli}) · {formatDateTime(team.createdAt)}
          </p>
        </div>
        <StatusBadge status={team.statusPesanan} />
      </div>

      {success ? <Alert variant="success" className="mt-4">{success}</Alert> : null}
      {error ? <Alert variant="error" title="Gagal mengganti pemain" className="mt-4">{error}</Alert> : null}

      <ul className="mt-4 space-y-3">
        {team.anggota.map((member, index) => (
          <li
            key={member.id}
            className={`rounded-2xl border p-4 ${
              member.aktif ? 'border-ink/10 bg-white' : 'border-ink/5 bg-ink/5 opacity-75'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">
                  {index + 1}. {member.nama}{' '}
                  {member.peran === 'kapten' ? <Badge variant="brand">Kapten</Badge> : null}
                </p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {member.nim} · {member.prodi}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                    QR {member.tiket.status}
                  </Badge>
                ) : (
                  <Badge variant="neutral">QR belum terbit</Badge>
                )}
                {member.aktif && team.statusPesanan === 'paid' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => startEdit(member)}
                    disabled={member.tiket?.status === 'used'}
                    title={
                      member.tiket?.status === 'used'
                        ? 'Pemain sudah check-in, QR tidak dapat diganti'
                        : 'Ganti pemain ini'
                    }
                  >
                    <Icon name="edit" className="h-3.5 w-3.5" />
                    Ganti Pemain
                  </Button>
                ) : null}
              </div>
            </div>

            {editingId === member.id ? (
              <form onSubmit={(event) => submit(event, member.id)} className="mt-4 space-y-3 rounded-2xl bg-cream p-4">
                <p className="text-xs leading-relaxed text-ink-soft">
                  Pemain lama akan dinonaktifkan, QR lama dibuat void, dan QR baru diterbitkan untuk
                  pemain baru (pesanan Lunas).
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Nama Pemain Baru"
                    required
                    value={form.nama}
                    onChange={(event) => setForm({ ...form, nama: event.target.value })}
                    placeholder="Nama lengkap"
                  />
                  <Input
                    label="NIM"
                    required
                    value={form.nim}
                    onChange={(event) => setForm({ ...form, nim: event.target.value })}
                    placeholder="NIM"
                  />
                  <Input
                    label="Prodi"
                    required
                    value={form.prodi}
                    onChange={(event) => setForm({ ...form, prodi: event.target.value })}
                    placeholder="Prodi"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" loading={mutation.isPending}>
                    Simpan Penggantian
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingId(null)}
                    disabled={mutation.isPending}
                  >
                    Batal
                  </Button>
                </div>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function AdminFutsalPage() {
  const queryClient = useQueryClient();
  const teamsQuery = useQuery({
    queryKey: ['admin-futsal'],
    queryFn: () => api.get<FutsalTeam[]>('/admin/futsal'),
  });
  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => api.get<AdminOverview>('/admin/overview'),
  });
  const ticketsQuery = useQuery({
    queryKey: ['admin-jenis-tiket'],
    queryFn: () => api.get<JenisTiket[]>('/admin/jenis-tiket'),
  });

  const futsalTicket = (ticketsQuery.data ?? []).find((ticket) => ticket.kode === 'futsal');

  const toggleMutation = useMutation({
    mutationFn: (aktif: boolean) =>
      api.patch<JenisTiket>(`/admin/jenis-tiket/${futsalTicket?.id}`, { aktif }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-jenis-tiket'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-futsal'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['acara'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-acara'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Lomba Futsal</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Tim &amp; Pemain Futsal
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Kelola pendaftar tim dan ganti pemain. QR pemain lama otomatis batal saat diganti.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {overviewQuery.data ? (
            <Badge variant="brand" icon="trophy">
              {overviewQuery.data.futsal.terpakai} / {overviewQuery.data.futsal.kuota} tim terdaftar
            </Badge>
          ) : null}
          {futsalTicket ? (
            <Button
              type="button"
              variant={futsalTicket.aktif ? 'outline' : 'primary'}
              loading={toggleMutation.isPending}
              onClick={() => toggleMutation.mutate(!futsalTicket.aktif)}
            >
              <Icon name={futsalTicket.aktif ? 'close' : 'check'} className="h-4 w-4" />
              {futsalTicket.aktif ? 'Tutup Pendaftaran Futsal' : 'Buka Pendaftaran Futsal'}
            </Button>
          ) : null}
        </div>
      </div>

      {toggleMutation.isError ? (
        <Alert variant="error" title="Gagal mengubah pendaftaran futsal">
          {getErrorMessage(toggleMutation.error)}
        </Alert>
      ) : null}
      {futsalTicket && !futsalTicket.aktif ? (
        <Alert variant="warning" title="Pendaftaran futsal sedang ditutup">
          Pembeli tidak dapat membuat pesanan futsal baru sampai pendaftaran dibuka kembali.
        </Alert>
      ) : null}

      {teamsQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : teamsQuery.isError ? (
        <Card className="p-6 text-sm text-coral">Gagal memuat data tim futsal.</Card>
      ) : (teamsQuery.data ?? []).length === 0 ? (
        <Card className="p-10 text-center">
          <Icon name="trophy" className="mx-auto h-10 w-10 text-ink/15" />
          <p className="mt-3 font-display text-lg font-bold text-ink">Belum ada tim terdaftar</p>
          <p className="mt-1 text-sm text-ink-soft">
            Tim yang membuat pesanan futsal (pending/lunas) akan muncul di sini.
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {(teamsQuery.data ?? []).map((team) => (
            <TeamCard key={team.id} team={team} />
          ))}
        </div>
      )}
    </div>
  );
}
