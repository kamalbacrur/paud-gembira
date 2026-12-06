export type CapaianCode = "BB" | "MB" | "BSH" | "BSB";

export type JenisKelaminLabel = "Laki-Laki" | "Perempuan";

export const AGAMA_OPTIONS = [
  "Islam",
  "Kristen Protestan",
  "Katolik",
  "Hindu",
  "Buddha",
  "Konghucu",
] as const;

export type AgamaOption = (typeof AGAMA_OPTIONS)[number];

export function normalizeAgama(raw?: string | null): AgamaOption {
  const clean = (raw ?? "").trim().toLowerCase();
  if (clean.includes("protestan") || clean === "kristen") return "Kristen Protestan";
  if (clean.includes("katolik")) return "Katolik";
  if (clean.includes("hindu")) return "Hindu";
  if (clean.includes("buddha") || clean.includes("budha")) return "Buddha";
  if (clean.includes("konghucu") || clean.includes("khonghucu")) return "Konghucu";
  return "Islam";
}

export function normalizeJenisKelamin(raw?: string | null): JenisKelaminLabel {
  const clean = (raw ?? "").trim().toLowerCase();
  if (
    clean === "l" ||
    clean === "laki-laki" ||
    clean === "laki laki" ||
    clean.startsWith("laki")
  ) {
    return "Laki-Laki";
  }
  return "Perempuan";
}

export interface AnakItem {
  id: number;
  inisial: string;
  nama: string;
  namaPanggilan?: string;
  kelas: string;
  usia: string;
  nomorInduk?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  jenisKelamin?: JenisKelaminLabel;
  agama?: AgamaOption | string;
  anakKe?: string;
  namaOrangTua?: string;
  noTeleponOrtu?: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamat?: string;
}

export interface IndikatorItem {
  id: number;
  idAspek?: number;
  kode: string;
  aspek: string;
  deskripsi?: string;
  label: string;
}

export interface ObservasiItem {
  id: string;
  kegiatanId: string;
  anakId: number;
  indikatorId: number;
  capaian: CapaianCode;
  catatan: string;
  createdAt: string;
  synced: boolean;
}

export interface KegiatanItem {
  id: string;
  judul: string;
  tema: string;
  tanggal: string;
  waktu: string;
  aspek: string;
  tujuan: string;
  status: "Berlangsung" | "Selesai";
  isToday: boolean;
  pesertaIds: number[];
}

export interface AnekdotItem {
  id: string;
  anakId: number;
  tanggal: string;
  waktu: string;
  waktuLabel: string;
  tempat: string;
  uraianKejadian: string;
  analisisGuru: string;
  aspekTags: string[];
  updatedBy: string;
  updatedAtLabel: string;
  synced: boolean;
}

export interface HasilKaryaItem {
  id: string;
  anakId: number;
  kegiatanId: string;
  judulKarya: string;
  namaFile: string;
  ukuranLabel: string;
  previewUrl?: string;
  keterangan: string;
  tanggalLabel: string;
  aspek: string;
  synced: boolean;
}

export type RaporStatus =
  | "siap_disusun"
  | "data_kurang"
  | "draf"
  | "revisi"
  | "diajukan"
  | "disetujui";

export interface RaporAspekNarasi {
  aspek: string;
  capaian: CapaianCode;
  narasi: string;
  revisedNote?: string;
}

export interface RaporItem {
  anakId: number;
  semester: "1" | "2";
  status: RaporStatus;
  observasiCount: number;
  anekdotCount: number;
  karyaCount: number;
  missingAspek: string[];
  catatanKepala?: string;
  disetujuiOleh?: string;
  tanggalDisetujui?: string;
  savedAtLabel: string;
  detailAspek: RaporAspekNarasi[];
}

// Mulai bersih tanpa data dummy Figma (semua data diisi dari Supabase)
export const ANAK_KELAS_A: AnakItem[] = [];

export const ASPEK_LIST = [
  "Nilai Agama & Budi Pekerti",
  "Fisik-Motorik",
  "Kognitif",
  "Bahasa",
  "Sosial Emosional",
  "Seni",
] as const;

export const INDIKATOR_LIST: IndikatorItem[] = [
  {
    id: 1,
    kode: "KOG-01",
    aspek: "Kognitif",
    label: "Kognitif · Mengenal warna dasar",
  },
  {
    id: 2,
    kode: "SEN-01",
    aspek: "Seni",
    label: "Seni & Motorik Halus · Mencampur warna primer",
  },
  {
    id: 3,
    kode: "NAM-01",
    aspek: "Nilai Agama & Budi Pekerti",
    label: "Nilai Agama & Budi Pekerti · Berdoa sebelum kegiatan",
  },
  {
    id: 4,
    kode: "SOS-01",
    aspek: "Sosial Emosional",
    label: "Sosial Emosional · Mau berbagi alat dengan teman",
  },
  {
    id: 5,
    kode: "BHS-01",
    aspek: "Bahasa",
    label: "Bahasa · Menceritakan hasil karya sendiri",
  },
];

export const CAPAIAN_OPTIONS: { code: CapaianCode; label: string }[] = [
  { code: "BB", label: "Belum Berkembang" },
  { code: "MB", label: "Mulai Berkembang" },
  { code: "BSH", label: "Berkembang Sesuai Harapan" },
  { code: "BSB", label: "Berkembang Sangat Baik" },
];

// Gunakan versi v2 agar cache dummy Figma v1 di browser otomatis bersih
const ANAK_STORAGE_KEY = "pg_anak_list_v2";
const INDIKATOR_STORAGE_KEY = "pg_indikator_list_v2";
const KEGIATAN_STORAGE_KEY = "pg_kegiatan_list_v2";
const OBSERVASI_STORAGE_KEY = "pg_observasi_list_v2";
const ANEKDOT_STORAGE_KEY = "pg_anekdot_list_v2";
const KARYA_STORAGE_KEY = "pg_karya_list_v2";
const RAPOR_STORAGE_KEY = "pg_rapor_list_v2";

export const DEFAULT_RAPOR: RaporItem[] = [];
export const DEFAULT_KEGIATAN: KegiatanItem[] = [];
export const DEFAULT_OBSERVASI: ObservasiItem[] = [];
export const DEFAULT_ANEKDOT: AnekdotItem[] = [];
export const DEFAULT_KARYA: HasilKaryaItem[] = [];

export function loadAnakList(): AnakItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ANAK_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AnakItem[]) : [];
  } catch {
    return [];
  }
}

export function saveAnakList(items: AnakItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ANAK_STORAGE_KEY, JSON.stringify(items));
}

export function loadIndikatorList(): IndikatorItem[] {
  if (typeof window === "undefined") return INDIKATOR_LIST;
  try {
    const raw = window.localStorage.getItem(INDIKATOR_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as IndikatorItem[]) : [];
    return parsed.length > 0 ? parsed : INDIKATOR_LIST;
  } catch {
    return INDIKATOR_LIST;
  }
}

export function saveIndikatorList(items: IndikatorItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(INDIKATOR_STORAGE_KEY, JSON.stringify(items));
}

export function findAnakById(id?: number): AnakItem {
  const list = loadAnakList();
  const found = id !== undefined ? list.find((a) => a.id === id) : list[0];
  return (
    found ??
    list[0] ?? {
      id: id ?? 0,
      inisial: "—",
      nama: "Belum ada data anak",
      kelas: "Kelas A",
      usia: "-",
    }
  );
}

export function loadKegiatanList(): KegiatanItem[] {
  if (typeof window === "undefined") return DEFAULT_KEGIATAN;
  try {
    const raw = window.localStorage.getItem(KEGIATAN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as KegiatanItem[]) : DEFAULT_KEGIATAN;
  } catch {
    return DEFAULT_KEGIATAN;
  }
}

export function saveKegiatanList(items: KegiatanItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEGIATAN_STORAGE_KEY, JSON.stringify(items));
}

export function loadObservasiList(): ObservasiItem[] {
  if (typeof window === "undefined") return DEFAULT_OBSERVASI;
  try {
    const raw = window.localStorage.getItem(OBSERVASI_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ObservasiItem[]) : DEFAULT_OBSERVASI;
  } catch {
    return DEFAULT_OBSERVASI;
  }
}

export function saveObservasiList(items: ObservasiItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(OBSERVASI_STORAGE_KEY, JSON.stringify(items));
}

export function loadAnekdotList(): AnekdotItem[] {
  if (typeof window === "undefined") return DEFAULT_ANEKDOT;
  try {
    const raw = window.localStorage.getItem(ANEKDOT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AnekdotItem[]) : DEFAULT_ANEKDOT;
  } catch {
    return DEFAULT_ANEKDOT;
  }
}

export function saveAnekdotList(items: AnekdotItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ANEKDOT_STORAGE_KEY, JSON.stringify(items));
}

export function loadKaryaList(): HasilKaryaItem[] {
  if (typeof window === "undefined") return DEFAULT_KARYA;
  try {
    const raw = window.localStorage.getItem(KARYA_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as HasilKaryaItem[]) : DEFAULT_KARYA;
  } catch {
    return DEFAULT_KARYA;
  }
}

export function saveKaryaList(items: HasilKaryaItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KARYA_STORAGE_KEY, JSON.stringify(items));
}

export function loadRaporList(): RaporItem[] {
  if (typeof window === "undefined") return DEFAULT_RAPOR;
  try {
    const raw = window.localStorage.getItem(RAPOR_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as RaporItem[]) : DEFAULT_RAPOR;
  } catch {
    return DEFAULT_RAPOR;
  }
}

export function saveRaporList(items: RaporItem[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RAPOR_STORAGE_KEY, JSON.stringify(items));
}
