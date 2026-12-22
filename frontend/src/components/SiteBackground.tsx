import { cn } from '@/lib/cn';

type SiteBackgroundProps = {
  /** Seberapa kuat lapisan putih di atas gambar (agar konten tetap terbaca). */
  veil?: 'light' | 'medium' | 'strong';
  className?: string;
};

const veilClass = {
  light: 'bg-white/35',
  medium: 'bg-white/55',
  strong: 'bg-white/75',
} as const;

/**
 * Background Exporia Vol. 2 dengan gambar tetap diam (fixed) di belakang seluruh halaman,
 * dengan sedikit blur + veil putih supaya teks baked-in pada gambar tidak mengganggu konten.
 */
export function SiteBackground({ veil = 'medium', className }: SiteBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-sky-soft', className)}
    >
      <div
        className="absolute -inset-4 bg-cover bg-center bg-no-repeat blur-[3px]"
        style={{ backgroundImage: "url('/exporia-bg.webp')" }}
      />
      <div className={cn('absolute inset-0', veilClass[veil])} />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white/50 to-transparent" />
    </div>
  );
}
