import { z } from 'zod';

export const scanSchema = z.object({
  kodeQr: z.string().trim().min(8, 'Kode QR tidak valid.').max(96),
  sesi: z.enum(['seminar', 'malam_puncak', 'futsal']),
});

export type ScanInput = z.infer<typeof scanSchema>;

export const scanRecentQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

export const scanSummaryQuerySchema = z.object({
  sesi: z.enum(['seminar', 'malam_puncak', 'futsal']).optional(),
});
