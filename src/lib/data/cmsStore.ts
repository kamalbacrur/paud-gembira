export interface GuruCmsItem {
  id: number;
  nip: string;
  nama: string;
  email: string;
  noTelepon: string;
  kelas: string;
  statusAktif: boolean;
  progresObservasi: string;
  raporDiajukan: number;
  totalAnak: number;
}

export interface KelasCmsItem {
  id: number;
  namaKelas: string;
  tahunAjaran: string;
  waliKelas: string;
  jumlahAnak: number;
}

export interface AnakCmsItem {
  id: number;
  nomorInduk: string;
  namaAnak: string;
  kelas: string;
  jenisKelamin: "L" | "P";
  tanggalLahir: string;
  namaOrangTua: string;
  noTeleponOrtu: string;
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

export interface TemplatNarasiItem {
  id: number;
  aspek: string;
  capaian: "BB" | "MB" | "BSH" | "BSB";
  kalimat: string;
}

export interface PenggunaCmsItem {
  id: number;
  username: string;
  nama: string;
  email: string;
  peran: "operator" | "kepala_paud" | "guru";
  statusAktif: boolean;
}

export const INITIAL_GURU_CMS: GuruCmsItem[] = [
  {
    id: 1,
    nip: "19890101 201501 2 001",
    nama: "Bu Marsuli",
    email: "marsuli@gmail.com",
    noTelepon: "0812-1000-0001",
    kelas: "Kelas A",
    statusAktif: true,
    progresObservasi: "8/24 anak",
    raporDiajukan: 2,
    totalAnak: 24,
  },
  {
    id: 2,
    nip: "19900202 201601 2 002",
    nama: "Bu Fitri",
    email: "fitri@gmail.com",
    noTelepon: "0812-1000-0002",
    kelas: "Kelas B",
    statusAktif: true,
    progresObservasi: "18/22 anak",
    raporDiajukan: 14,
    totalAnak: 22,
  },
  {
    id: 3,
    nip: "19910303 201701 2 003",
    nama: "Bu Eka",
    email: "eka@gmail.com",
    noTelepon: "0812-1000-0003",
    kelas: "Kelas C",
    statusAktif: true,
    progresObservasi: "20/20 anak",
    raporDiajukan: 20,
    totalAnak: 20,
  },
  {
    id: 4,
    nip: "19920404 201801 2 004",
    nama: "Bu Ade",
    email: "ade@gmail.com",
    noTelepon: "0812-1000-0004",
    kelas: "Kelas A",
    statusAktif: true,
    progresObservasi: "12/24 anak",
    raporDiajukan: 6,
    totalAnak: 24,
  },
  {
    id: 5,
    nip: "19930505 201901 2 005",
    nama: "Bu Handarti",
    email: "handarti@gmail.com",
    noTelepon: "0812-1000-0005",
    kelas: "Kelas B",
    statusAktif: true,
    progresObservasi: "15/22 anak",
    raporDiajukan: 10,
    totalAnak: 22,
  },
];

export const INITIAL_KELAS_CMS: KelasCmsItem[] = [
  { id: 1, namaKelas: "Kelas A", tahunAjaran: "2026/2027", waliKelas: "Rina Pratiwi", jumlahAnak: 24 },
  { id: 2, namaKelas: "Kelas B", tahunAjaran: "2026/2027", waliKelas: "Siti Rahma", jumlahAnak: 22 },
  { id: 3, namaKelas: "Kelas C", tahunAjaran: "2026/2027", waliKelas: "Dewi Kartika", jumlahAnak: 20 },
  { id: 4, namaKelas: "Kelas Persiapan", tahunAjaran: "2026/2027", waliKelas: "Belum ditentukan", jumlahAnak: 0 },
];

export const INITIAL_ANAK_CMS: AnakCmsItem[] = [
  {
    id: 1,
    nomorInduk: "2026001",
    namaAnak: "Alya Putri",
    kelas: "Kelas A",
    jenisKelamin: "P",
    tanggalLahir: "2021-03-14",
    namaOrangTua: "Ibu Nur Aini",
    noTeleponOrtu: "0812-3456-4521",
    statusRapor: "Diajukan",
  },
  {
    id: 2,
    nomorInduk: "2026002",
    namaAnak: "Bima Saputra",
    kelas: "Kelas A",
    jenisKelamin: "L",
    tanggalLahir: "2021-06-22",
    namaOrangTua: "Bapak Hendra Saputra",
    noTeleponOrtu: "0813-4422-8810",
    statusRapor: "Draf",
  },
  {
    id: 3,
    nomorInduk: "2026003",
    namaAnak: "Citra Lestari",
    kelas: "Kelas A",
    jenisKelamin: "P",
    tanggalLahir: "2022-01-08",
    namaOrangTua: "Ibu Ratna Lestari",
    noTeleponOrtu: "0857-1109-2309",
    statusRapor: "Belum",
  },
  {
    id: 4,
    nomorInduk: "2026004",
    namaAnak: "Dimas Pratama",
    kelas: "Kelas A",
    jenisKelamin: "L",
    tanggalLahir: "2021-05-19",
    namaOrangTua: "Bapak Budi Pratama",
    noTeleponOrtu: "0812-8877-3321",
    statusRapor: "Disetujui",
  },
];

export const INITIAL_PERIODE_CMS: PeriodeCmsItem[] = [
  {
    id: 1,
    tahunAjaran: "2026/2027",
    semester: "1",
    tanggalMulai: "2026-07-13",
    tanggalSelesai: "2026-12-20",
    status: "aktif",
  },
  {
    id: 2,
    tahunAjaran: "2025/2026",
    semester: "2",
    tanggalMulai: "2026-01-05",
    tanggalSelesai: "2026-06-20",
    status: "selesai",
  },
];

export const INITIAL_TEMPLAT_NARASI: TemplatNarasiItem[] = [
  {
    id: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    capaian: "BSH",
    kalimat:
      "{nama_anak} terbiasa berdoa sebelum dan sesudah kegiatan tanpa diingatkan, serta menunjukkan sikap mau berbagi saat bermain bersama teman.",
  },
  {
    id: 2,
    aspek: "Kognitif",
    capaian: "BSH",
    kalimat:
      "{nama_anak} mampu mengenal warna dasar, mengelompokkan benda sesuai bentuk, dan mulai menyusun pola sederhana secara mandiri.",
  },
  {
    id: 3,
    aspek: "Bahasa",
    capaian: "MB",
    kalimat:
      "{nama_anak} mulai berani menceritakan pengalamannya di depan kelompok kecil dengan bantuan pertanyaan pemantik dari guru.",
  },
  {
    id: 4,
    aspek: "Sosial Emosional",
    capaian: "BSB",
    kalimat:
      "{nama_anak} menunjukkan kepedulian tinggi terhadap teman, sigap membantu, dan mampu mengenali serta mengelola perasaannya dengan baik.",
  },
];

export const INITIAL_PENGGUNA_CMS: PenggunaCmsItem[] = [
  {
    id: 1,
    username: "adminpaud",
    nama: "Operator PAUD Gembira",
    email: "adminpaud@gmail.com",
    peran: "operator",
    statusAktif: true,
  },
  {
    id: 2,
    username: "kepsek06",
    nama: "Kepala PAUD RW 06",
    email: "kepsek06@gmail.com",
    peran: "kepala_paud",
    statusAktif: true,
  },
  {
    id: 3,
    username: "marsuli",
    nama: "Bu Marsuli",
    email: "marsuli@gmail.com",
    peran: "guru",
    statusAktif: true,
  },
  {
    id: 4,
    username: "fitri",
    nama: "Bu Fitri",
    email: "fitri@gmail.com",
    peran: "guru",
    statusAktif: true,
  },
  {
    id: 5,
    username: "eka",
    nama: "Bu Eka",
    email: "eka@gmail.com",
    peran: "guru",
    statusAktif: true,
  },
  {
    id: 6,
    username: "ade",
    nama: "Bu Ade",
    email: "ade@gmail.com",
    peran: "guru",
    statusAktif: true,
  },
  {
    id: 7,
    username: "handarti",
    nama: "Bu Handarti",
    email: "handarti@gmail.com",
    peran: "guru",
    statusAktif: true,
  },
];
