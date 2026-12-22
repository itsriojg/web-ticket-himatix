import { z } from 'zod';
import { nimSchema } from '../pesanan/pesanan.schema';

export const futsalParamsSchema = z.object({
  timId: z.string().uuid(),
  anggotaId: z.string().uuid(),
});

export const gantiPemainSchema = z.object({
  nama: z.string().trim().min(2, 'Nama pemain minimal 2 karakter.').max(120),
  nim: nimSchema,
  prodi: z.string().trim().min(2, 'Prodi minimal 2 karakter.').max(120),
});

export type GantiPemainInput = z.infer<typeof gantiPemainSchema>;
