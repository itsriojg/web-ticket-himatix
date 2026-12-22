import { Badge } from '@/components/ui/Badge';
import { STATUS_LABEL, type StatusPesanan } from '@/types/exporia';

const config: Record<StatusPesanan, { variant: 'sunny' | 'sky' | 'mint' | 'coral' | 'neutral'; label?: string }> = {
  pending: { variant: 'sunny' },
  perlu_dicek: { variant: 'sky' },
  paid: { variant: 'mint' },
  expired: { variant: 'neutral' },
  cancelled: { variant: 'coral' },
};

export function StatusBadge({ status }: { status: string }) {
  const key = (status in config ? status : 'pending') as StatusPesanan;
  return <Badge variant={config[key].variant}>{STATUS_LABEL[key]}</Badge>;
}
