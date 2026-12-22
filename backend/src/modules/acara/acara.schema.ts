import { z } from 'zod';

export const updateAcaraSchema = z.object({
  nama: z.string().trim().min(3).max(160).optional(),
  deskripsi: z.string().trim().min(10).max(5000).optional(),
  lokasi: z.string().trim().min(3).max(255).optional(),
  alamat: z.string().trim().max(500).nullable().optional(),
  tanggalMulai: z.string().datetime({ offset: true }).optional(),
  tanggalSelesai: z.string().datetime({ offset: true }).optional(),
  qrisNama: z.string().trim().max(120).nullable().optional(),
  whatsappAdmin: z
    .string()
    .trim()
    .regex(/^[0-9]{8,15}$/, 'Nomor WhatsApp harus berupa angka 8-15 digit tanpa tanda plus.')
    .nullable()
    .optional(),
  expiryHours: z.coerce.number().int().min(1).max(168).optional(),
  penjualanBukaAt: z.string().datetime({ offset: true }).nullable().optional(),
  penjualanTutupAt: z.string().datetime({ offset: true }).nullable().optional(),
  aktif: z.boolean().optional(),
});

export type UpdateAcaraInput = z.infer<typeof updateAcaraSchema>;

export const jenisTiketParamsSchema = z.object({
  id: z.string().uuid(),
});

export const updateJenisTiketSchema = z.object({
  nama: z.string().trim().min(2).max(120).optional(),
  deskripsi: z.string().trim().max(2000).nullable().optional(),
  harga: z.coerce.number().int().min(0).max(1_000_000_000).optional(),
  kuota: z.coerce.number().int().min(1).max(100_000).nullable().optional(),
  aktif: z.boolean().optional(),
});

export type UpdateJenisTiketInput = z.infer<typeof updateJenisTiketSchema>;
