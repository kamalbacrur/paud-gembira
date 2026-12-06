-- ============================================================================
-- MIGRASI BIODATA ANAK LENGKAP (Sesuai Keterangan Diri Anak di Rapor PAUD)
-- Aman dijalankan berulang kali (idempoten) di Supabase SQL Editor.
-- ============================================================================

ALTER TABLE public.anak
  ADD COLUMN IF NOT EXISTS nama_panggilan VARCHAR(80),
  ADD COLUMN IF NOT EXISTS tempat_lahir VARCHAR(100),
  ADD COLUMN IF NOT EXISTS agama VARCHAR(30) DEFAULT 'Islam',
  ADD COLUMN IF NOT EXISTS anak_ke VARCHAR(30),
  ADD COLUMN IF NOT EXISTS pekerjaan_ayah VARCHAR(100),
  ADD COLUMN IF NOT EXISTS pekerjaan_ibu VARCHAR(100);
