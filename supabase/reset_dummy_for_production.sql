-- ============================================================================
-- PAUD Gembira RW 06 — RESET DATA DUMMY UNTUK GO-LIVE (PRODUCTION)
-- ============================================================================
-- CARA PAKAI:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New Query.
-- 2. Copy-paste seluruh isi file ini lalu klik RUN.
-- 3. Setelah selesai, lakukan Logout lalu Login ulang di aplikasi agar cache
--    browser (localStorage) ikut bersih dari data dummy sebelumnya.
--
-- YANG DIBERSIHKAN (DATA DUMMY):
--   - Seluruh rapor, detail rapor, observasi, hasil karya, kegiatan, anekdot,
--     dan status baca notifikasi di database.
--   - Seluruh data murid dummy (`anak`).
--   - Seluruh data guru dummy (`guru`, `guru_kelas`, dan akun login `guru`).
--   - Periode arsip uji coba di luar tahun ajaran aktif (2026/2027).
--   (Catatan: file foto dummy di Storage bucket `hasil-karya` dikosongkan
--    lewat menu Supabase Dashboard -> Storage -> hasil-karya -> Empty bucket)
--
-- YANG DIPERTAHANKAN (DATA MASTER INTI):
--   - Akun Operator PAUD & Kepala PAUD (`pengguna` & `auth.users`).
--   - Master Kurikulum (`aspek_perkembangan`, `indikator`, `templat_narasi`,
--     `templat_anekdot`).
--   - Daftar Kelas (`kelas`) — relasi guru dikosongkan agar siap diisi guru asli.
--   - Periode Penilaian tahun ajaran aktif (`2026/2027` Semester 1 & Semester 2).
-- ============================================================================

BEGIN;

-- 1. Bersihkan seluruh data transaksi penilaian, kegiatan, karya, dan rapor
TRUNCATE TABLE
  public.detail_rapor,
  public.rapor_naratif,
  public.observasi,
  public.hasil_karya,
  public.peserta_kegiatan,
  public.kegiatan_pembelajaran,
  public.catatan_anekdot
RESTART IDENTITY CASCADE;

-- Bersihkan status baca notifikasi jika tabel sudah dimigrasikan
DO $$
BEGIN
  IF to_regclass('public.notifikasi_dibaca') IS NOT NULL THEN
    EXECUTE 'TRUNCATE TABLE public.notifikasi_dibaca RESTART IDENTITY CASCADE';
  END IF;
END $$;

-- 2. Bersihkan seluruh data murid dummy (siap diisi data asli via Impor Excel)
TRUNCATE TABLE public.anak RESTART IDENTITY CASCADE;

-- 3. Lepas penugasan guru dummy dari tabel kelas, lalu bersihkan guru & akun guru dummy
UPDATE public.kelas SET id_guru = NULL;

DO $$
BEGIN
  IF to_regclass('public.guru_kelas') IS NOT NULL THEN
    EXECUTE 'TRUNCATE TABLE public.guru_kelas RESTART IDENTITY CASCADE';
  END IF;
END $$;

DELETE FROM public.guru;
SELECT setval(
  pg_get_serial_sequence('public.guru', 'id_guru'),
  1,
  false
);

-- Hapus akun login khusus peran 'guru' (Operator & Kepala PAUD TETAP AMAN)
DO $$
DECLARE
  v_guru_auth_ids UUID[];
BEGIN
  SELECT ARRAY_AGG(auth_user_id)
  INTO v_guru_auth_ids
  FROM public.pengguna
  WHERE peran = 'guru'
    AND auth_user_id IS NOT NULL;

  DELETE FROM public.pengguna
  WHERE peran = 'guru';

  IF v_guru_auth_ids IS NOT NULL AND array_length(v_guru_auth_ids, 1) > 0 THEN
    DELETE FROM auth.users
    WHERE id = ANY(v_guru_auth_ids);
  END IF;
END $$;

-- 4. Rapikan periode penilaian: pertahankan tahun ajaran aktif (2026/2027)
--    Ubah '2026/2027' di bawah ini jika tahun ajaran live Anda berbeda.
DELETE FROM public.periode_penilaian
WHERE tahun_ajaran <> '2026/2027';

UPDATE public.periode_penilaian
SET status = CASE WHEN semester = '1' THEN 'aktif'::status_periode_enum ELSE 'selesai'::status_periode_enum END
WHERE tahun_ajaran = '2026/2027';

-- Catatan Storage: Supabase melarang DELETE langsung pada `storage.objects` via SQL.
-- Setelah query ini sukses, kosongkan foto dummy lewat Dashboard:
-- Supabase -> Storage -> bucket `hasil-karya` -> menu (...) -> Empty bucket.

COMMIT;

-- ============================================================================
-- VERIFIKASI HASIL RESET (Ringkasan jumlah baris tersisa per tabel)
-- ============================================================================
SELECT 'pengguna (Operator & Kepala PAUD)' AS tabel, COUNT(*) AS jumlah_baris FROM public.pengguna
UNION ALL SELECT 'kelas (Master Kelas)', COUNT(*) FROM public.kelas
UNION ALL SELECT 'periode_penilaian (Aktif)', COUNT(*) FROM public.periode_penilaian
UNION ALL SELECT 'aspek_perkembangan', COUNT(*) FROM public.aspek_perkembangan
UNION ALL SELECT 'indikator', COUNT(*) FROM public.indikator
UNION ALL SELECT 'templat_narasi', COUNT(*) FROM public.templat_narasi
UNION ALL SELECT 'anak (harus 0)', COUNT(*) FROM public.anak
UNION ALL SELECT 'guru (harus 0)', COUNT(*) FROM public.guru
UNION ALL SELECT 'kegiatan_pembelajaran (harus 0)', COUNT(*) FROM public.kegiatan_pembelajaran
UNION ALL SELECT 'observasi (harus 0)', COUNT(*) FROM public.observasi
UNION ALL SELECT 'hasil_karya (harus 0)', COUNT(*) FROM public.hasil_karya
UNION ALL SELECT 'catatan_anekdot (harus 0)', COUNT(*) FROM public.catatan_anekdot
UNION ALL SELECT 'rapor_naratif (harus 0)', COUNT(*) FROM public.rapor_naratif;
