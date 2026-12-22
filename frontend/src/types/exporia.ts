export type StatusPesanan = 'pending' | 'perlu_dicek' | 'paid' | 'expired' | 'cancelled';
export type SesiScan = 'seminar' | 'malam_puncak' | 'futsal';
export type AdminRole = 'admin' | 'petugas';

export interface PaketIsi {
  sesi: string;
  namaSesi: string;
}

export interface JenisTiket {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  harga: number;
  aktif: boolean;
  urutan: number;
  paketIsi: PaketIsi[];
  kuota?: number | null;
  terpakai?: number;
}

export interface Acara {
  id: string;
  nama: string;
  slug: string;
  deskripsi: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  lokasi: string;
  alamat: string | null;
  qrisNama: string | null;
  whatsappAdmin: string | null;
  qrisImageUrl: string | null;
  expiryHours: number;
  penjualanBukaAt: string | null;
  penjualanTutupAt: string | null;
  penjualanStatus: 'aktif' | 'ditutup' | 'belum_dibuka';
  aktif: boolean;
  jenisTiket: JenisTiket[];
  diperbaruiPada: string;
}

export interface Tiket {
  id: string;
  sesi: string;
  jenisNama: string;
  status: string;
  kodeQr: string | null;
  scannedAt: string | null;
  anggota: { nama: string; nim: string; prodi: string } | null;
}

export interface AnggotaFutsal {
  id: string;
  nama: string;
  nim: string;
  prodi: string;
  peran: string;
  aktif: boolean;
  tiket?: { id: string; status: string; sesi: string; scannedAt: string | null } | null;
}

export interface FutsalInfo {
  id: string;
  namaTim: string;
  anggota: AnggotaFutsal[];
}

export interface ItemPesanan {
  jenisTiketId: string;
  kode: string;
  nama: string;
  qty: number;
  hargaSatuan: number;
  subtotal: number;
}

export interface Pesanan {
  kodePesanan: string;
  status: StatusPesanan;
  nama: string;
  nim: string;
  prodi: string;
  asalKampus: string | null;
  nominal: number;
  kodeUnik: number;
  totalNominal: number;
  expiredAt: string;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  buktiUploadedAt: string | null;
  hasBukti: boolean;
  catatanAdmin: string | null;
  items: ItemPesanan[];
  futsal: FutsalInfo | null;
  tickets: Tiket[];
  linkToken?: string;
  link?: string;
}

export interface RiwayatStatus {
  id: string;
  dariStatus: string | null;
  keStatus: string;
  catatan: string | null;
  adminNama: string | null;
  createdAt: string;
}

export interface AdminOrderListItem {
  id: string;
  kodePesanan: string;
  nama: string;
  nim: string;
  prodi: string;
  status: StatusPesanan;
  nominal: number;
  kodeUnik: number;
  totalNominal: number;
  hasBukti: boolean;
  buktiUploadedAt: string | null;
  expiredAt: string;
  createdAt: string;
  paidAt: string | null;
  catatanAdmin: string | null;
  namaTim: string | null;
  items: Array<{ nama: string; qty: number }>;
}

export interface AdminOrderDetail extends Omit<Pesanan, 'futsal' | 'tickets'> {
  id: string;
  futsal: {
    id: string;
    namaTim: string;
    anggota: Array<{
      id: string;
      nama: string;
      nim: string;
      prodi: string;
      peran: string;
      aktif: boolean;
      tiket: { id: string; status: string; sesi: string; scannedAt: string | null } | null;
    }>;
  } | null;
  tickets: Tiket[];
  riwayat: RiwayatStatus[];
}

export interface AdminContext {
  id: string;
  nama: string;
  email: string;
  role: AdminRole;
}

export interface AdminOverview {
  pesanan: {
    total: number;
    pending: number;
    perluDicek: number;
    paid: number;
    expired: number;
    cancelled: number;
    menungguVerifikasi: number;
  };
  pendapatan: number;
  tiket: { total: number; active: number; used: number; void: number };
  futsal: { terpakai: number; kuota: number };
}

export interface FutsalTeam {
  id: string;
  namaTim: string;
  pesananId: string;
  kodePesanan: string;
  statusPesanan: string;
  namaPembeli: string;
  nimPembeli: string;
  createdAt: string;
  anggota: Array<{
    id: string;
    nama: string;
    nim: string;
    prodi: string;
    peran: string;
    aktif: boolean;
    tiket: { id: string; status: string; sesi: string; scannedAt: string | null } | null;
  }>;
}

export interface OfflinePaidData {
  generatedAt: string;
  orders: Array<{
    kodePesanan: string;
    nama: string;
    nim: string;
    prodi: string;
    namaTim: string | null;
    tickets: Array<{
      kodeQr: string;
      sesi: string;
      status: string;
      anggotaNama: string | null;
      anggotaNim: string | null;
    }>;
  }>;
}

export interface ScanResult {
  ticketId: string;
  sesi: string;
  status: 'used';
  scannedAt: string;
  kodePesanan: string;
  nama: string;
  nim: string;
  prodi: string;
  jenisNama: string;
  anggota: { nama: string; nim: string; prodi: string } | null;
}

export interface ScanSummary {
  sesi: string | null;
  total: number;
  aktif: number;
  hadir: number;
  batal: number;
  perSesi: Array<{ sesi: string; total: number; aktif: number; hadir: number; batal: number }>;
}

export interface RecentScan {
  ticketId: string;
  sesi: string;
  kodePesanan: string;
  nama: string;
  nim: string;
  prodi: string;
  jenisNama: string;
  anggotaNama: string | null;
  scannedAt: string;
  scannedByNama: string | null;
}

export const SESI_LABEL: Record<string, string> = {
  seminar: 'Seminar Nasional',
  malam_puncak: 'Malam Puncak',
  futsal: 'Lomba Futsal',
};

export const STATUS_LABEL: Record<StatusPesanan, string> = {
  pending: 'Menunggu Pembayaran',
  perlu_dicek: 'Perlu Dicek',
  paid: 'Lunas',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
};
