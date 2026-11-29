-- ============================================================================
-- Migrasi Label Jenis Kelamin: 'L' / 'P' -> 'Laki-Laki' / 'Perempuan'
-- Jalankan 1x di Supabase SQL Editor agar isi tabel public.anak di database
-- juga tersimpan langsung sebagai 'Laki-Laki' dan 'Perempuan'.
-- ============================================================================

ALTER TABLE public.anak
  ALTER COLUMN jenis_kelamin TYPE VARCHAR(20)
  USING CASE
    WHEN LOWER(TRIM(jenis_kelamin::text)) IN ('l', 'laki-laki', 'laki laki') THEN 'Laki-Laki'
    ELSE 'Perempuan'
  END;

ALTER TABLE public.anak
  DROP CONSTRAINT IF EXISTS anak_jenis_kelamin_check;

ALTER TABLE public.anak
  ADD CONSTRAINT anak_jenis_kelamin_check
  CHECK (jenis_kelamin IN ('Laki-Laki', 'Perempuan'));
