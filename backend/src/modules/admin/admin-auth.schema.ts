import { z } from 'zod';

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(190),
  password: z.string().min(1, 'Password wajib diisi.').max(200),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
