import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

export function Logo({
  className,
  variant = 'dark',
  withTagline = false,
}: {
  className?: string;
  variant?: 'dark' | 'light';
  withTagline?: boolean;
}) {
  return (
    <Link
      to="/"
      className={cn('inline-flex items-center gap-2.5', className)}
      aria-label="HIMATIX situs tiket Exporia HIMATIF 2027"
    >
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display text-xl font-extrabold tracking-tight',
            variant === 'light' ? 'text-white' : 'text-ink',
          )}
        >
          HIMATIX
        </span>
        {withTagline ? (
          <span
            className={cn(
              'mt-1 text-[9px] font-semibold tracking-wide',
              variant === 'light' ? 'text-white/70' : 'text-ink-soft',
            )}
          >
            Web Tiket Exporia HIMATIF 2027
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn('relative inline-flex h-9 w-9 items-center justify-center', className)}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
        <path
          d="M24 3.5l5.9 14.6L45 24l-15.1 5.9L24 44.5l-5.9-14.6L3 24l15.1-5.9L24 3.5Z"
          fill="#7656F6"
        />
        <path
          d="M24 13.5l2.8 6.9 6.9 2.8-6.9 2.8-2.8 6.9-2.8-6.9-6.9-2.8 6.9-2.8 2.8-6.9Z"
          fill="#FFCA45"
        />
        <circle cx="39" cy="9" r="4" fill="#FF6B6B" />
        <circle cx="9" cy="38" r="3.5" fill="#42FCA6" />
        <circle cx="41" cy="38" r="2.5" fill="#4CA9FF" />
      </svg>
    </span>
  );
}
