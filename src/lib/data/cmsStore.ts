import type { JenisKelaminLabel } from "@/lib/data/guruStore";

export interface GuruCmsItem {
  id: number;
  idPengguna?: number;
  nip: string;
  nama: string;
  email: string;
  noTelepon: string;
  kelas: string;
  kelasIds: number[];
  kelasNames: string[];
  statusAktif: boolean;
  progresObservasi: string;
  raporDiajukan: number;
  totalAnak: number;
}

export interface KelasCmsItem {
  id: number;
  idGuru?: number | null;
  guruIds: number[];
  guruNames: string[];
  namaKelas: string;
  tahunAjaran: string;
  guruMengajar: string;
  /** Alias kompatibilitas ke guruMengajar */
  waliKelas: string;
  jumlahAnak: number;
}

export interface AnakCmsItem {
  id: number;
  nomorInduk: string;
  namaAnak: string;
  namaPanggilan?: string;
  kelas: string;
  jenisKelamin: JenisKelaminLabel;
  tempatLahir?: string;
  tanggalLahir: string;
  agama?: string;
  anakKe?: string;
  namaOrangTua: string;
  noTeleponOrtu: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamat?: string;
  statusRapor: "Belum" | "Draf" | "Diajukan" | "Disetujui";
}

export interface PeriodeCmsItem {
  id: number;
  tahunAjaran: string;
  semester: "1" | "2";
  tanggalMulai: string;
  tanggalSelesai: string;
  status: "aktif" | "selesai";
}

export interface SemesterHistoryRow {
  idAnak: number;
  nomorInduk: string;
  namaAnak: string;
  namaPanggilan?: string;
  jenisKelamin: JenisKelaminLabel;
  tempatLahir?: string;
  tanggalLahir: string;
  agama?: string;
  anakKe?: string;
  kelas: string;
  waliKelas: string;
  namaOrangTua: string;
  noTeleponOrtu: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamat?: string;
  idPeriode: number;
  tahunAjaran: string;
  semester: "1" | "2";
  idRapor?: number;
  statusRapor: "Belum" | "Draf" | "Diajukan" | "Disetujui";
  tanggalDisetujui: string;
  catatanKepala: string;
  kegiatanCount: number;
  observasiCount: number;
  karyaCount: number;
  detailAspek: { aspek: string; capaian: string; narasi: string }[];
}

export interface TemplatNarasiItem {
  id: number;
  aspek: string;
  capaian: "BB" | "MB" | "BSH" | "BSB";
  kalimat: string;
}

export type SifatKejadianAnekdot = "positif" | "pendampingan";

export interface TemplatAnekdotItem {
  id: number;
  idAspek: number;
  aspek: string;
  labelSingkat: string;
  sifatKejadian: SifatKejadianAnekdot;
  templatUraian: string;
  templatTindakLanjut: string;
  statusAktif: boolean;
  urutan: number;
}

export interface PenggunaCmsItem {
  id: number;
  username: string;
  nama: string;
  email: string;
  peran: "operator" | "kepala_paud" | "guru";
  statusAktif: boolean;
}

// Mulai bersih tanpa data dummy hardcode — seluruh data dimuat langsung dari Supabase
export const INITIAL_GURU_CMS: GuruCmsItem[] = [];
export const INITIAL_KELAS_CMS: KelasCmsItem[] = [];
export const INITIAL_ANAK_CMS: AnakCmsItem[] = [];
export const INITIAL_PERIODE_CMS: PeriodeCmsItem[] = [];
export const INITIAL_TEMPLAT_NARASI: TemplatNarasiItem[] = [];
export const INITIAL_PENGGUNA_CMS: PenggunaCmsItem[] = [];
