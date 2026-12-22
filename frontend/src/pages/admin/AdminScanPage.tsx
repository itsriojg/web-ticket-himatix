import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import jsQR from 'jsqr';
import { api } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { Card, Skeleton } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Icon } from '@/components/Icon';
import {
  SESI_LABEL,
  type RecentScan,
  type ScanResult,
  type ScanSummary,
  type SesiScan,
} from '@/types/exporia';

const sessions: SesiScan[] = ['seminar', 'malam_puncak', 'futsal'];

function CameraScanner({
  onDetected,
  disabled,
}: {
  onDetected: (code: string) => void;
  disabled?: boolean;
}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const callbackRef = useRef(onDetected);

  const secureContext = typeof window !== 'undefined' && window.isSecureContext;

  useEffect(() => {
    callbackRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    if (!active) {
      return;
    }
    let cancelled = false;
    let raf = 0;
    let lastScan = 0;
    const cleanupVideo = videoRef.current;

    async function start() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) {
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Browser ini tidak mendukung akses kamera. Gunakan input kode manual.');
        setActive(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        video.srcObject = stream;
        await video.play();
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const videoEl: HTMLVideoElement = video;
        const canvasEl: HTMLCanvasElement = canvas;

        const tick = (time: number) => {
          if (cancelled) {
            return;
          }
          if (videoEl.readyState === videoEl.HAVE_ENOUGH_DATA && time - lastScan > 220) {
            lastScan = time;
            const width = videoEl.videoWidth;
            const height = videoEl.videoHeight;
            if (width > 0 && height > 0 && context) {
              const scale = Math.min(1, 720 / Math.max(width, height));
              canvasEl.width = Math.max(1, Math.floor(width * scale));
              canvasEl.height = Math.max(1, Math.floor(height * scale));
              context.drawImage(videoEl, 0, 0, canvasEl.width, canvasEl.height);
              const imageData = context.getImageData(0, 0, canvasEl.width, canvasEl.height);
              const result = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'attemptBoth',
              });
              if (result?.data) {
                cancelled = true;
                stream.getTracks().forEach((track) => track.stop());
                streamRef.current = null;
                setActive(false);
                callbackRef.current(result.data);
                return;
              }
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (cameraError) {
        if (cancelled) {
          return;
        }
        const name = (cameraError as { name?: string }).name;
        setError(
          name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Izinkan akses kamera di browser atau gunakan input kode manual.'
            : name === 'NotFoundError'
              ? 'Kamera tidak ditemukan pada perangkat ini. Gunakan input kode manual.'
              : 'Gagal membuka kamera. Pastikan halaman diakses lewat HTTPS dan coba lagi.',
        );
        setActive(false);
      }
    }

    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (cleanupVideo) {
        cleanupVideo.srcObject = null;
      }
    };
  }, [active]);

  return (
    <div>
      {!secureContext ? (
        <Alert variant="warning" title="Kamera membutuhkan HTTPS" className="mb-4">
          Halaman ini tidak diakses melalui HTTPS/localhost, jadi kamera browser tidak dapat
          digunakan. Gunakan input kode manual atau buka melalui HTTPS.
        </Alert>
      ) : null}

      <div className="relative overflow-hidden rounded-2xl border border-ink/10 bg-ink/95">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`aspect-video w-full object-cover ${active ? 'block' : 'hidden'}`}
        />
        {!active ? (
          <div className="flex aspect-video w-full flex-col items-center justify-center px-4 text-center text-white/80">
            <Icon name="camera" className="h-10 w-10 text-white/30" />
            <p className="mt-3 text-sm font-semibold">Kamera belum aktif</p>
            <p className="mt-1 max-w-sm text-xs text-white/60">
              Klik tombol &ldquo;Mulai Kamera&rdquo; lalu arahkan ke QR tiket. Pastikan pencahayaan cukup.
            </p>
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-44 w-44 rounded-2xl border-4 border-mint/90 shadow-[0_0_0_9999px_rgba(41,36,56,0.25)]" />
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>

      {error ? <Alert variant="error" title="Kamera" className="mt-3">{error}</Alert> : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {active ? (
          <Button type="button" variant="outline" onClick={() => setActive(false)}>
            <Icon name="close" className="h-4 w-4" />
            Hentikan Kamera
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => {
              setError(null);
              setActive(true);
            }}
            disabled={!secureContext || disabled}
          >
            <Icon name="camera" className="h-4 w-4" />
            Mulai Kamera
          </Button>
        )}
        <span className="self-center text-xs text-ink-soft">
          {disabled ? 'Memproses scan...' : 'QR terbaca otomatis saat berada di dalam kotak.'}
        </span>
      </div>
    </div>
  );
}

export function AdminScanPage() {
  const queryClient = useQueryClient();
  const [sesi, setSesi] = useState<SesiScan>('seminar');
  const [manualCode, setManualCode] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const summaryQuery = useQuery({
    queryKey: ['scan-summary', sesi],
    queryFn: () => api.get<ScanSummary>('/scan/summary', { sesi }),
    refetchInterval: 15_000,
  });

  const recentQuery = useQuery({
    queryKey: ['scan-recent'],
    queryFn: () => api.get<RecentScan[]>('/scan/recent', { limit: 12 }),
    refetchInterval: 15_000,
  });

  const scanMutation = useMutation({
    mutationFn: (kodeQr: string) => api.post<ScanResult>('/scan', { kodeQr, sesi }),
    onSuccess: (data) => {
      setScanError(null);
      setResult(data);
      setManualCode('');
      void queryClient.invalidateQueries({ queryKey: ['scan-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['scan-recent'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (error) => {
      setResult(null);
      setScanError(getErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: ['scan-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['scan-recent'] });
    },
  });

  function runScan(code: string) {
    const trimmed = code.trim();
    if (!trimmed) {
      setScanError('Kode QR tidak boleh kosong.');
      return;
    }
    if (scanMutation.isPending) {
      return;
    }
    setResult(null);
    setScanError(null);
    scanMutation.mutate(trimmed);
  }

  const summary = summaryQuery.data;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Kehadiran</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
          Scan QR Tiket
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Pilih sesi yang sedang berlangsung, lalu pindai QR peserta atau masukkan kode QR secara
          manual. Scan bersifat satu kali dan terikat sesi.
        </p>
      </div>

      <Card className="p-4 sm:p-5">
        <p className="text-sm font-semibold text-ink">Sesi aktif untuk scan</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {sessions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setSesi(item);
                setResult(null);
                setScanError(null);
              }}
              className={`rounded-xl border-2 px-4 py-3 text-left text-sm font-bold transition ${
                sesi === item
                  ? 'border-brand bg-brand text-white'
                  : 'border-ink/10 bg-white text-ink hover:border-brand/40'
              }`}
              aria-pressed={sesi === item}
            >
              {SESI_LABEL[item]}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-ink">Pindai dengan Kamera</h2>
              <Badge variant="sky">{SESI_LABEL[sesi]}</Badge>
            </div>
            <div className="mt-4">
              <CameraScanner onDetected={runScan} disabled={scanMutation.isPending} />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Input Kode Manual</h2>
            <p className="mt-1 text-xs text-ink-soft">
              Alternatif bila kamera tidak tersedia. Tempel atau ketik isi kode QR tiket.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                runScan(manualCode);
              }}
              className="mt-4 space-y-3"
            >
              <Input
                label="Kode QR"
                required
                value={manualCode}
                onChange={(event) => setManualCode(event.target.value.trim())}
                placeholder="Tempel kode QR di sini"
                icon="qr"
              />
              <Button type="submit" loading={scanMutation.isPending} disabled={!manualCode.trim()}>
                <Icon name="check" className="h-4 w-4" />
                Verifikasi &amp; Scan ({SESI_LABEL[sesi]})
              </Button>
            </form>
          </Card>

          {result ? (
            <div className="rounded-2xl border border-mint/50 bg-mint-soft p-5" role="status">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0f8a52] text-white">
                  <Icon name="check" className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-lg font-extrabold text-[#0b6b40]">
                    Scan berhasil untuk {SESI_LABEL[result.sesi] ?? result.sesi}
                  </p>
                  <p className="mt-1 text-sm font-bold text-ink">{result.nama}</p>
                  <p className="text-xs text-ink-soft">
                    {result.nim} · {result.prodi}
                  </p>
                  {result.anggota ? (
                    <p className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-xs text-ink">
                      Pemain <strong>{result.anggota.nama}</strong> ({result.anggota.nim} ·{' '}
                      {result.anggota.prodi})
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs text-ink-soft">
                    {result.jenisNama} · Pesanan {result.kodePesanan} ·{' '}
                    {formatDateTime(result.scannedAt)} WIB
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {scanError ? (
            <Alert variant="error" title="Scan ditolak">
              {scanError}
            </Alert>
          ) : null}
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Ringkasan Kehadiran</h2>
            {summaryQuery.isLoading || !summary ? (
              <Skeleton className="mt-4 h-28" />
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-mint-soft p-4">
                    <p className="text-xs font-semibold text-[#0b6b40]">Hadir</p>
                    <p className="font-display text-3xl font-extrabold text-ink">{summary.hadir}</p>
                  </div>
                  <div className="rounded-2xl bg-sky-soft p-4">
                    <p className="text-xs font-semibold text-[#155a96]">Belum Hadir (aktif)</p>
                    <p className="font-display text-3xl font-extrabold text-ink">{summary.aktif}</p>
                  </div>
                  <div className="rounded-2xl bg-cream p-4">
                    <p className="text-xs font-semibold text-ink-soft">Total Tiket</p>
                    <p className="font-display text-2xl font-extrabold text-ink">{summary.total}</p>
                  </div>
                  <div className="rounded-2xl bg-coral-soft p-4">
                    <p className="text-xs font-semibold text-[#a83232]">Void/Batal</p>
                    <p className="font-display text-2xl font-extrabold text-ink">{summary.batal}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {summary.perSesi.map((item) => (
                    <div
                      key={item.sesi}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs ${
                        item.sesi === sesi ? 'border-brand/30 bg-brand-soft/40' : 'border-ink/10'
                      }`}
                    >
                      <span className="font-bold text-ink">{SESI_LABEL[item.sesi] ?? item.sesi}</span>
                      <span className="text-ink-soft">
                        {item.hadir} hadir · {item.aktif} aktif · {item.total} total
                      </span>
                    </div>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-3"
                  onClick={() => void summaryQuery.refetch()}
                >
                  <Icon name="refresh" className="h-3.5 w-3.5" />
                  Muat ulang ringkasan
                </Button>
              </>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-ink">Scan Terbaru</h2>
              <Badge variant="neutral">12 terakhir</Badge>
            </div>
            {recentQuery.isLoading ? (
              <Skeleton className="mt-4 h-40" />
            ) : (recentQuery.data ?? []).length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-ink/15 px-4 py-8 text-center text-sm text-ink-soft">
                Belum ada tiket yang dipindai.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-ink/5">
                {(recentQuery.data ?? []).map((scan) => (
                  <li key={`${scan.ticketId}-${scan.scannedAt}`} className="flex justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink">
                        {scan.nama}
                        {scan.anggotaNama ? ` · ${scan.anggotaNama}` : ''}
                      </p>
                      <p className="text-ink-soft">
                        {scan.nim} · {SESI_LABEL[scan.sesi] ?? scan.sesi}
                      </p>
                      <p className="text-ink-soft">
                        {formatDateTime(scan.scannedAt)} WIB
                        {scan.scannedByNama ? ` · ${scan.scannedByNama}` : ''}
                      </p>
                    </div>
                    <Badge variant="mint" className="h-fit shrink-0">
                      hadir
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
