export type CapaianCode = "BB" | "MB" | "BSH" | "BSB";

export interface AnakItem {
  id: number;
  inisial: string;
  nama: string;
  kelas: string;
  usia: string;
}

export interface IndikatorItem {
  id: number;
  kode: string;
  aspek: string;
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

export const ANAK_KELAS_A: AnakItem[] = [
  { id: 1, inisial: "AP", nama: "Alya Putri", kelas: "Kelas A", usia: "5 tahun" },
  { id: 2, inisial: "BS", nama: "Bima Saputra", kelas: "Kelas A", usia: "5 tahun" },
  { id: 3, inisial: "CL", nama: "Citra Lestari", kelas: "Kelas A", usia: "4 tahun" },
  { id: 4, inisial: "DP", nama: "Dimas Pratama", kelas: "Kelas A", usia: "5 tahun" },
  { id: 5, inisial: "EF", nama: "Eka Fitriani", kelas: "Kelas A", usia: "5 tahun" },
  { id: 6, inisial: "FA", nama: "Farhan Aditya", kelas: "Kelas A", usia: "4 tahun" },
  { id: 7, inisial: "GR", nama: "Gita Rahmawati", kelas: "Kelas A", usia: "5 tahun" },
  { id: 8, inisial: "HN", nama: "Hafiz Nugroho", kelas: "Kelas A", usia: "5 tahun" },
];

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

const KEGIATAN_STORAGE_KEY = "pg_kegiatan_list_v1";
const OBSERVASI_STORAGE_KEY = "pg_observasi_list_v1";
const ANEKDOT_STORAGE_KEY = "pg_anekdot_list_v1";
const KARYA_STORAGE_KEY = "pg_karya_list_v1";
const RAPOR_STORAGE_KEY = "pg_rapor_list_v1";

export const DEFAULT_RAPOR: RaporItem[] = [
  {
    anakId: 1,
    semester: "1",
    status: "siap_disusun",
    observasiCount: 12,
    anekdotCount: 4,
    karyaCount: 3,
    missingAspek: [],
    savedAtLabel: "09.42",
    detailAspek: [
      {
        aspek: "Nilai Agama & Budi Pekerti",
        capaian: "BSH",
        narasi:
          "Alya terbiasa berdoa sebelum makan dan mengucapkan terima kasih saat dibantu teman. Ia juga mulai mengingatkan teman untuk antre.",
      },
      {
        aspek: "Kognitif",
        capaian: "BSH",
        narasi:
          "Alya dapat menyebut warna merah, kuning, dan biru tanpa bantuan, serta mengelompokkan balok berdasarkan warna.",
      },
      {
        aspek: "Bahasa",
        capaian: "MB",
        narasi:
          "Alya mulai berani bercerita di depan teman, meski masih perlu dipancing dengan pertanyaan sederhana.",
      },
      {
        aspek: "Fisik-Motorik",
        capaian: "BSH",
        narasi:
          "Alya mampu menggunting mengikuti garis lurus dan melukis jari dengan koordinasi tangan yang baik.",
      },
      {
        aspek: "Sosial-Emosional",
        capaian: "BSB",
        narasi:
          "Alya senang membantu teman merapikan alat bermain dan menunjukkan empati saat teman bersedih.",
      },
      {
        aspek: "Seni",
        capaian: "BSH",
        narasi:
          "Alya antusias mengeksplorasi pencampuran warna primer dan bangga menceritakan gambar keluarganya.",
      },
    ],
  },
  {
    anakId: 2,
    semester: "1",
    status: "revisi",
    observasiCount: 10,
    anekdotCount: 5,
    karyaCount: 2,
    missingAspek: [],
    catatanKepala:
      "Tambahkan contoh konkret saat Bima membantu teman di bagian Sosial-Emosional agar orang tua mendapat gambaran lebih jelas.",
    savedAtLabel: "10.24",
    detailAspek: [
      {
        aspek: "Nilai Agama & Budi Pekerti",
        capaian: "BSH",
        narasi:
          "Bima terbiasa berdoa sebelum dan sesudah kegiatan tanpa diingatkan, serta mau berbagi mainan dengan teman.",
      },
      {
        aspek: "Sosial-Emosional",
        capaian: "BSB",
        narasi:
          "Bima menunjukkan sikap peduli yang menonjol. Saat Citra kesulitan membuka bekal, Bima sigap membantu dan menunggunya selesai.",
        revisedNote: "Bagian ini diperbarui sesuai catatan Kepala PAUD",
      },
      {
        aspek: "Kognitif",
        capaian: "BSH",
        narasi:
          "Bima mampu menyusun balok hingga 12 tingkat dan mengenal pola warna dasar dengan baik.",
      },
    ],
  },
  {
    anakId: 3,
    semester: "1",
    status: "data_kurang",
    observasiCount: 4,
    anekdotCount: 1,
    karyaCount: 0,
    missingAspek: ["Bahasa", "Seni"],
    savedAtLabel: "-",
    detailAspek: [],
  },
  {
    anakId: 4,
    semester: "1",
    status: "disetujui",
    observasiCount: 14,
    anekdotCount: 6,
    karyaCount: 4,
    missingAspek: [],
    disetujuiOleh: "Sari Wulandari",
    tanggalDisetujui: "14 Okt 2026, 13.05",
    savedAtLabel: "13.05",
    detailAspek: [
      {
        aspek: "Nilai Agama & Budi Pekerti",
        capaian: "BSH",
        narasi:
          "Dimas terbiasa berdoa sebelum belajar dan mengucapkan salam dengan ramah kepada guru dan teman.",
      },
      {
        aspek: "Kognitif",
        capaian: "BSB",
        narasi:
          "Dimas sangat tekun saat menyusun menara balok dan mampu memecahkan masalah sederhana secara mandiri.",
      },
      {
        aspek: "Bahasa",
        capaian: "BSH",
        narasi:
          "Dimas mampu menyampaikan pendapat dengan kalimat lengkap dan mendengarkan teman saat bercerita.",
      },
    ],
  },
];

export const DEFAULT_KEGIATAN: KegiatanItem[] = [
  {
    id: "keg-1",
    judul: "Lukis Jari Warna Primer",
    tema: "Warna di Sekitarku",
    tanggal: "Senin, 13 Okt 2026",
    waktu: "08.00–09.00",
    aspek: "Seni & Motorik Halus",
    tujuan: "Anak mengenal warna primer dan mencampurnya menjadi warna baru.",
    status: "Berlangsung",
    isToday: true,
    pesertaIds: [1, 2, 3, 4, 5, 6, 7, 8],
  },
];

export const DEFAULT_OBSERVASI: ObservasiItem[] = [
  {
    id: "obs-1",
    kegiatanId: "keg-1",
    anakId: 1,
    indikatorId: 1,
    capaian: "BSH",
    catatan: "Alya menyebut merah, kuning, dan biru tanpa bantuan.",
    createdAt: "09.12",
    synced: true,
  },
];

export const DEFAULT_ANEKDOT: AnekdotItem[] = [
  {
    id: "ank-1",
    anakId: 2,
    tanggal: "Senin, 13 Okt 2026",
    waktu: "09.41",
    waktuLabel: "Hari ini · 09.41",
    tempat: "Area makan",
    uraianKejadian:
      "Bima menawarkan bantuan saat Citra kesulitan membuka bekal. Bima membuka tutupnya pelan-pelan, lalu menunggu sampai Citra selesai sebelum kembali ke tempat duduknya.",
    analisisGuru:
      "Beri pujian spesifik dan ajak Bima jadi “teman penolong” minggu ini.",
    aspekTags: ["Sosial Emosional", "Nilai Agama & Budi Pekerti"],
    updatedBy: "Bu Rina",
    updatedAtLabel: "13 Okt 2026, 09.45",
    synced: true,
  },
  {
    id: "ank-2",
    anakId: 1,
    tanggal: "Minggu, 12 Okt 2026",
    waktu: "10.15",
    waktuLabel: "Kemarin · 10.15",
    tempat: "Sudut baca",
    uraianKejadian:
      "Alya bercerita tentang liburan ke rumah nenek dengan urutan kejadian yang runtut.",
    analisisGuru:
      "Dorong Alya menceritakan kembali gambar yang dibuatnya di depan kelompok kecil.",
    aspekTags: ["Bahasa"],
    updatedBy: "Bu Rina",
    updatedAtLabel: "12 Okt 2026, 10.20",
    synced: true,
  },
  {
    id: "ank-3",
    anakId: 4,
    tanggal: "Sabtu, 10 Okt 2026",
    waktu: "08.30",
    waktuLabel: "10 Okt · 08.30",
    tempat: "Sentra balok",
    uraianKejadian:
      "Dimas menyusun balok setinggi 12 tingkat dan mencoba lagi saat menara roboh.",
    analisisGuru:
      "Dimas menunjukkan ketekunan dan pemahaman keseimbangan bentuk yang baik.",
    aspekTags: ["Kognitif"],
    updatedBy: "Bu Rina",
    updatedAtLabel: "10 Okt 2026, 08.45",
    synced: true,
  },
];

export const DEFAULT_KARYA: HasilKaryaItem[] = [
  {
    id: "kry-1",
    anakId: 1,
    kegiatanId: "keg-1",
    judulKarya: "Lukisan Pelangi",
    namaFile: "lukisan-pelangi.jpg",
    ukuranLabel: "2,1 MB",
    keterangan:
      "Alya mencampur warna merah dan kuning untuk membuat jingga pada lengkungan pelangi.",
    tanggalLabel: "13 Okt 2026",
    aspek: "Seni & Motorik Halus",
    synced: true,
  },
  {
    id: "kry-2",
    anakId: 2,
    kegiatanId: "keg-1",
    judulKarya: "Menara Balok Warna",
    namaFile: "menara-balok-bima.jpg",
    ukuranLabel: "1,8 MB",
    keterangan:
      "Bima mengelompokkan balok berdasarkan warna primer lalu menyusunnya bertingkat.",
    tanggalLabel: "12 Okt 2026",
    aspek: "Kognitif",
    synced: true,
  },
];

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
