-- ============================================================================
-- MIGRASI GURU: nip -> no_ukg + RPC Login pakai Nama Lengkap (PAUD Gembira RW 06)
-- Aman dijalankan berulang kali (idempoten) di Supabase SQL Editor.
-- ============================================================================

-- 1. Ubah nama kolom guru.nip menjadi guru.no_ukg tanpa menghapus data lama
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'guru'
      AND column_name = 'nip'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'guru'
      AND column_name = 'no_ukg'
  ) THEN
    ALTER TABLE public.guru RENAME COLUMN nip TO no_ukg;
  END IF;
END $$;

-- 2. Fungsi RPC aman untuk login menggunakan Nama Lengkap Guru (atau username)
--    Mengembalikan email autentikasi internal yang terikat ke Supabase Auth.
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := LOWER(TRIM(COALESCE(p_identifier, '')));
  v_email TEXT;
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;

  -- Cocokkan Nama Lengkap di tabel guru terlebih dahulu (case-insensitive)
  SELECT p.email
  INTO v_email
  FROM public.guru g
  JOIN public.pengguna p ON p.id_pengguna = g.id_pengguna
  WHERE LOWER(TRIM(g.nama_guru)) = v_clean
  LIMIT 1;

  IF v_email IS NOT NULL THEN
    RETURN v_email;
  END IF;

  -- Cocokkan username atau nama tampilan yang tersimpan di tabel pengguna
  SELECT p.email
  INTO v_email
  FROM public.pengguna p
  WHERE LOWER(TRIM(p.username)) = v_clean
     OR LOWER(TRIM(p.email)) = v_clean
     OR LOWER(TRIM(REPLACE(p.password, 'managed-by-supabase-auth::', ''))) = v_clean
  LIMIT 1;

  RETURN v_email;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_login_email(TEXT) TO anon, authenticated, service_role;
