import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

export function CaptchaField({
  svg,
  answer,
  onAnswerChange,
  onRefresh,
  loading,
  error,
}: {
  svg?: string;
  answer: string;
  onAnswerChange: (value: string) => void;
  onRefresh: () => void;
  loading?: boolean;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="captcha-answer" className="text-sm font-semibold text-ink">
          CAPTCHA <span className="text-coral">*</span>
        </label>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition hover:text-brand-dark disabled:opacity-50"
        >
          <Icon name="refresh" className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          Muat ulang
        </button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex h-16 w-[190px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-ink/10 bg-white">
          {svg ? (
            <div
              className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
              // SVG dibuat server sendiri dari karakter CAPTCHA acak.
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <span className="text-xs text-ink-soft">Memuat...</span>
          )}
        </div>
        <input
          id="captcha-answer"
          value={answer}
          onChange={(event) => onAnswerChange(event.target.value.toUpperCase())}
          placeholder="Ketik kode di samping"
          autoComplete="off"
          maxLength={10}
          className={cn(
            'h-11 w-full flex-1 rounded-xl border-2 border-ink/10 bg-white px-4 text-sm font-bold uppercase tracking-[0.2em] text-ink placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-soft/60 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15',
            error && 'border-coral',
          )}
        />
      </div>
      {error ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-coral" role="alert">
          <Icon name="alert" className="h-3.5 w-3.5" /> {error}
        </p>
      ) : (
        <p className="text-xs text-ink-soft">Kode CAPTCHA tidak membedakan huruf besar/kecil.</p>
      )}
    </div>
  );
}

export function FormErrorAlert({ message }: { message?: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <div
      className="flex gap-3 rounded-2xl border border-coral/30 bg-coral-soft px-4 py-3 text-sm text-[#a83232]"
      role="alert"
    >
      <Icon name="alert" className="mt-0.5 h-4.5 w-4.5 shrink-0" />
      <p className="leading-relaxed">{message}</p>
    </div>
  );
}

export function FormActions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-3">{children}</div>;
}

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" onClick={onClick}>
      <Icon name="arrow-left" className="h-4 w-4" />
      Kembali
    </Button>
  );
}
