-- ============================================================================
-- PAUD Gembira RW 06 — Sistem Informasi Perkembangan Anak & Rapor Naratif
-- Database Schema (PostgreSQL / Supabase)
-- Berdasarkan ERD PAUD Gembira (14 Tabel + Optimasi PWA Offline Sync + RLS)
-- ============================================================================

-- Aktifkan ekstensi UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUM TYPES
-- ============================================================================
DO $$ BEGIN
  CREATE TYPE peran_pengguna AS ENUM ('operator', 'guru', 'kepala_paud');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE jenis_kelamin_enum AS ENUM ('Laki-Laki', 'Perempuan');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE semester_enum AS ENUM ('1', '2');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE status_periode_enum AS ENUM ('aktif', 'selesai');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE capaian_enum AS ENUM ('BB', 'MB', 'BSH', 'BSB');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE status_rapor_enum AS ENUM ('draf', 'diajukan', 'disetujui');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 2. TRIGGER HELPER UNTUK UPDATED_AT (OFFLINE SYNC)
-- ============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 3. TABEL MASTER & AUTENTIKASI
-- ============================================================================

-- 3.1 pengguna
CREATE TABLE IF NOT EXISTS pengguna (
  id_pengguna   SERIAL PRIMARY KEY,
  auth_user_id  UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  username      VARCHAR(50) NOT NULL UNIQUE,
  email         VARCHAR(150) UNIQUE,
  password      VARCHAR(255) NOT NULL DEFAULT '',
  peran         peran_pengguna NOT NULL DEFAULT 'guru',
  status_aktif  BOOLEAN NOT NULL DEFAULT TRUE,
  dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2 guru
CREATE TABLE IF NOT EXISTS guru (
  id_guru       SERIAL PRIMARY KEY,
  id_pengguna   INT UNIQUE REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
  no_ukg        VARCHAR(30) UNIQUE,
  nama_guru     VARCHAR(100) NOT NULL,
  no_telepon    VARCHAR(20),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.3 kelas
CREATE TABLE IF NOT EXISTS kelas (
  id_kelas      SERIAL PRIMARY KEY,
  id_guru       INT REFERENCES guru(id_guru) ON DELETE SET NULL,
  nama_kelas    VARCHAR(50) NOT NULL,
  tahun_ajaran  VARCHAR(9) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.3b guru_kelas (relasi banyak-ke-banyak: 1 kelas bisa diajar >1 guru mengajar)
CREATE TABLE IF NOT EXISTS guru_kelas (
  id_guru_kelas SERIAL PRIMARY KEY,
  id_kelas      INT NOT NULL REFERENCES kelas(id_kelas) ON DELETE CASCADE,
  id_guru       INT NOT NULL REFERENCES guru(id_guru) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_kelas, id_guru)
);

-- 3.4 anak
CREATE TABLE IF NOT EXISTS anak (
  id_anak               SERIAL PRIMARY KEY,
  id_kelas              INT NOT NULL REFERENCES kelas(id_kelas) ON DELETE RESTRICT,
  nisn                  VARCHAR(20) NOT NULL UNIQUE,
  nama_anak             VARCHAR(100) NOT NULL,
  nama_panggilan        VARCHAR(80),
  tempat_lahir          VARCHAR(100),
  tanggal_lahir         DATE NOT NULL,
  jenis_kelamin         jenis_kelamin_enum NOT NULL,
  agama                 VARCHAR(30) DEFAULT 'Islam',
  anak_ke               VARCHAR(30),
  nama_orang_tua        VARCHAR(100) NOT NULL,
  no_telepon_orang_tua  VARCHAR(20),
  pekerjaan_ayah        VARCHAR(100),
  pekerjaan_ibu         VARCHAR(100),
  alamat                TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.5 periode_penilaian
CREATE TABLE IF NOT EXISTS periode_penilaian (
  id_periode      SERIAL PRIMARY KEY,
  tahun_ajaran    VARCHAR(9) NOT NULL,
  semester        semester_enum NOT NULL,
  tanggal_mulai   DATE NOT NULL,
  tanggal_selesai DATE NOT NULL,
  status          status_periode_enum NOT NULL DEFAULT 'aktif',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tahun_ajaran, semester)
);

-- 3.6 aspek_perkembangan
CREATE TABLE IF NOT EXISTS aspek_perkembangan (
  id_aspek    SERIAL PRIMARY KEY,
  nama_aspek  VARCHAR(100) NOT NULL UNIQUE,
  deskripsi   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.7 indikator
CREATE TABLE IF NOT EXISTS indikator (
  id_indikator        SERIAL PRIMARY KEY,
  id_aspek            INT NOT NULL REFERENCES aspek_perkembangan(id_aspek) ON DELETE CASCADE,
  kode_indikator      VARCHAR(10) NOT NULL UNIQUE,
  deskripsi_indikator TEXT NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.8 templat_narasi
CREATE TABLE IF NOT EXISTS templat_narasi (
  id_templat      SERIAL PRIMARY KEY,
  id_aspek        INT NOT NULL REFERENCES aspek_perkembangan(id_aspek) ON DELETE CASCADE,
  capaian         capaian_enum NOT NULL,
  kalimat_templat TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_aspek, capaian)
);

-- ============================================================================
-- 4. TABEL TRANSAKSI HARIAN GURU (DENGAN CLIENT_ID UUID UNTUK OFFLINE SYNC)
-- ============================================================================

-- 4.1 catatan_anekdot
CREATE TABLE IF NOT EXISTS catatan_anekdot (
  id_anekdot      SERIAL PRIMARY KEY,
  client_id       UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  id_anak         INT NOT NULL REFERENCES anak(id_anak) ON DELETE CASCADE,
  id_guru         INT NOT NULL REFERENCES guru(id_guru) ON DELETE RESTRICT,
  tanggal         DATE NOT NULL DEFAULT CURRENT_DATE,
  waktu           TIME NOT NULL DEFAULT CURRENT_TIME,
  tempat          VARCHAR(100),
  uraian_kejadian TEXT NOT NULL,
  analisis_guru   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.2 kegiatan_pembelajaran
CREATE TABLE IF NOT EXISTS kegiatan_pembelajaran (
  id_kegiatan       SERIAL PRIMARY KEY,
  client_id         UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  id_kelas          INT NOT NULL REFERENCES kelas(id_kelas) ON DELETE CASCADE,
  id_guru           INT NOT NULL REFERENCES guru(id_guru) ON DELETE RESTRICT,
  id_periode        INT NOT NULL REFERENCES periode_penilaian(id_periode) ON DELETE RESTRICT,
  judul_kegiatan    VARCHAR(150) NOT NULL,
  tema              VARCHAR(100),
  tanggal_kegiatan  DATE NOT NULL DEFAULT CURRENT_DATE,
  deskripsi         TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.3 peserta_kegiatan
CREATE TABLE IF NOT EXISTS peserta_kegiatan (
  id_peserta    SERIAL PRIMARY KEY,
  client_id     UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  id_kegiatan   INT NOT NULL REFERENCES kegiatan_pembelajaran(id_kegiatan) ON DELETE CASCADE,
  id_anak       INT NOT NULL REFERENCES anak(id_anak) ON DELETE CASCADE,
  keterangan    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_kegiatan, id_anak)
);

-- 4.4 hasil_karya
CREATE TABLE IF NOT EXISTS hasil_karya (
  id_karya          SERIAL PRIMARY KEY,
  client_id         UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  id_peserta        INT NOT NULL REFERENCES peserta_kegiatan(id_peserta) ON DELETE CASCADE,
  judul_karya       VARCHAR(150) NOT NULL,
  file_dokumentasi  VARCHAR(255) NOT NULL,
  keterangan        TEXT,
  tanggal_unggah    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.5 observasi
CREATE TABLE IF NOT EXISTS observasi (
  id_observasi      SERIAL PRIMARY KEY,
  client_id         UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  id_peserta        INT NOT NULL REFERENCES peserta_kegiatan(id_peserta) ON DELETE CASCADE,
  id_indikator      INT NOT NULL REFERENCES indikator(id_indikator) ON DELETE RESTRICT,
  capaian           capaian_enum NOT NULL,
  catatan_observasi TEXT,
  tanggal_observasi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_peserta, id_indikator)
);

-- ============================================================================
-- 5. TABEL RAPOR NARATIF
-- ============================================================================

-- 5.1 rapor_naratif
CREATE TABLE IF NOT EXISTS rapor_naratif (
  id_rapor          SERIAL PRIMARY KEY,
  id_anak           INT NOT NULL REFERENCES anak(id_anak) ON DELETE CASCADE,
  id_periode        INT NOT NULL REFERENCES periode_penilaian(id_periode) ON DELETE RESTRICT,
  status            status_rapor_enum NOT NULL DEFAULT 'draf',
  catatan_kepala    TEXT,
  tanggal_dibuat    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tanggal_disetujui TIMESTAMPTZ,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_anak, id_periode)
);

-- 5.2 detail_rapor
CREATE TABLE IF NOT EXISTS detail_rapor (
  id_detail     SERIAL PRIMARY KEY,
  id_rapor      INT NOT NULL REFERENCES rapor_naratif(id_rapor) ON DELETE CASCADE,
  id_aspek      INT NOT NULL REFERENCES aspek_perkembangan(id_aspek) ON DELETE RESTRICT,
  narasi_draf   TEXT NOT NULL DEFAULT '',
  narasi_akhir  TEXT NOT NULL DEFAULT '',
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_rapor, id_aspek)
);

-- 5.3 notifikasi_dibaca (status baca notifikasi per akun lintas peran)
CREATE TABLE IF NOT EXISTS notifikasi_dibaca (
  id_baca      SERIAL PRIMARY KEY,
  id_pengguna  INT NOT NULL REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
  notif_key    VARCHAR(180) NOT NULL,
  dibaca_pada  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_pengguna, notif_key)
);

-- ============================================================================
-- 6. INDEXES UNTUK PERFORMA QUERY
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_anak_kelas ON anak(id_kelas);
CREATE INDEX IF NOT EXISTS idx_anekdot_anak_tanggal ON catatan_anekdot(id_anak, tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_kegiatan_kelas_tanggal ON kegiatan_pembelajaran(id_kelas, tanggal_kegiatan DESC);
CREATE INDEX IF NOT EXISTS idx_peserta_kegiatan ON peserta_kegiatan(id_kegiatan);
CREATE INDEX IF NOT EXISTS idx_observasi_peserta ON observasi(id_peserta);
CREATE INDEX IF NOT EXISTS idx_rapor_periode_status ON rapor_naratif(id_periode, status);

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) DASAR
-- ============================================================================
ALTER TABLE pengguna ENABLE ROW LEVEL SECURITY;
ALTER TABLE guru ENABLE ROW LEVEL SECURITY;
ALTER TABLE kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE anak ENABLE ROW LEVEL SECURITY;
ALTER TABLE catatan_anekdot ENABLE ROW LEVEL SECURITY;
ALTER TABLE periode_penilaian ENABLE ROW LEVEL SECURITY;
ALTER TABLE kegiatan_pembelajaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE peserta_kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE hasil_karya ENABLE ROW LEVEL SECURITY;
ALTER TABLE aspek_perkembangan ENABLE ROW LEVEL SECURITY;
ALTER TABLE indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE observasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE templat_narasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE rapor_naratif ENABLE ROW LEVEL SECURITY;
ALTER TABLE detail_rapor ENABLE ROW LEVEL SECURITY;

-- Helper function: ambil peran user saat ini
CREATE OR REPLACE FUNCTION current_user_peran()
RETURNS peran_pengguna AS $$
  SELECT peran FROM pengguna WHERE auth_user_id = auth.uid() AND status_aktif = TRUE LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Kebijakan contoh untuk pengguna terautentikasi (dapat diperketat per kelas)
CREATE POLICY "pengguna_baca_sendiri_atau_admin" ON pengguna
  FOR SELECT USING (
    auth_user_id = auth.uid()
    OR current_user_peran() IN ('operator', 'kepala_paud')
  );

CREATE POLICY "data_master_baca_semua_terautentikasi" ON aspek_perkembangan
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "indikator_baca_semua_terautentikasi" ON indikator
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "templat_baca_semua_terautentikasi" ON templat_narasi
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "periode_baca_semua_terautentikasi" ON periode_penilaian
  FOR SELECT USING (auth.role() = 'authenticated');

-- ============================================================================
-- 8. STORAGE BUCKET UNTUK FOTO HASIL KARYA (PRIVATE)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('hasil-karya', 'hasil-karya', FALSE)
ON CONFLICT (id) DO NOTHING;
