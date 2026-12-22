import { z } from 'zod';

export const nimSchema = z
  .string()
  .trim()
  .min(3, 'NIM minimal 3 karakter.')
  .max(30, 'NIM maksimal 30 karakter.')
  .regex(/^[A-Za-z0-9.-]+$/, 'NIM hanya boleh berisi huruf, angka, titik, atau tanda hubung.');

const anggotaFutsalSchema = z.object({
  nama: z.string().trim().min(2, 'Nama anggota minimal 2 karakter.').max(120),
  nim: nimSchema,
  prodi: z.string().trim().min(2, 'Prodi minimal 2 karakter.').max(120),
});

const itemPesananSchema = z.object({
  jenisTiketId: z.string().uuid('Jenis tiket tidak valid.'),
  qty: z.coerce.number().int().min(1).max(10),
});

export const createPesananSchema = z
  .object({
    captchaId: z.string().uuid('CAPTCHA tidak valid.'),
    captchaAnswer: z.string().trim().min(1, 'Jawab CAPTCHA terlebih dahulu.').max(20),
    nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120),
    nim: nimSchema,
    prodi: z.string().trim().min(2, 'Prodi minimal 2 karakter.').max(120),
    asalKampus: z.string().trim().max(160).optional().nullable(),
    items: z
      .array(itemPesananSchema)
      .min(1, 'Pilih minimal satu tiket.')
      .max(4)
      .refine(
        (items) => new Set(items.map((item) => item.jenisTiketId)).size === items.length,
        'Jenis tiket yang sama tidak boleh dipilih dua kali.',
      ),
    futsal: z
      .object({
        namaTim: z.string().trim().min(2, 'Nama tim minimal 2 karakter.').max(120),
        anggota: z.array(anggotaFutsalSchema).length(5, 'Tim futsal wajib berisi 5 anggota.'),
      })
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.futsal) {
      const nims = value.futsal.anggota.map((anggota) => anggota.nim.trim().toUpperCase());
      if (new Set(nims).size !== nims.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'NIM antar anggota tim tidak boleh sama.',
          path: ['futsal', 'anggota'],
        });
      }
    }
  });

export type CreatePesananInput = z.infer<typeof createPesananSchema>;

export const kodePesananParamsSchema = z.object({
  kode: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .transform((value) => value.toUpperCase()),
});

export const linkTokenParamsSchema = z.object({
  linkToken: z.string().trim().min(16).max(96),
});

export const lookupPesananSchema = z.object({
  kodePesanan: z.string().trim().min(4).max(32),
  nim: nimSchema,
});

export type LookupPesananInput = z.infer<typeof lookupPesananSchema>;

export const adminListPesananQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
  status: z
    .enum(['pending', 'perlu_dicek', 'paid', 'expired', 'cancelled'])
    .optional(),
  q: z.string().trim().max(100).optional(),
  semua: z.enum(['true', 'false']).default('false'),
});

export type AdminListPesananQuery = z.infer<typeof adminListPesananQuerySchema>;

export const adminPesananIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const adminUpdateStatusSchema = z.object({
  status: z.enum(['perlu_dicek', 'paid', 'cancelled']),
  catatan: z.string().trim().max(1000).nullable().optional(),
});

export type AdminUpdateStatusInput = z.infer<typeof adminUpdateStatusSchema>;
