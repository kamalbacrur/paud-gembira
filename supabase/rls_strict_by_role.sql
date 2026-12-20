-- ============================================================================
-- PAUD Gembira RW 06 — ROW LEVEL SECURITY (RLS) KETAT PER ROLE + BUCKET TTD PRIVATE
-- ============================================================================
-- Jalankan file ini di Supabase -> SQL Editor -> New Query -> Run.
-- Aman dijalankan ulang (idempoten).
-- Menggantikan policy terbuka `USING (true)` dari fix_all_permissions_and_seed.sql
-- dengan kontrol akses ketat berbasis peran (`operator`, `kepala_paud`, `guru`)
-- dan penegakan `status_aktif = TRUE` langsung di layer database.
-- ============================================================================

-- 1. Helper SECURITY DEFINER (bebas rekursi & terkunci search_path = public)
CREATE OR REPLACE FUNCTION public.current_user_peran()
RETURNS peran_pengguna
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT p.peran
  FROM public.pengguna p
  WHERE p.auth_user_id = auth.uid()
    AND p.status_aktif = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_id_pengguna()
RETURNS INT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT p.id_pengguna
  FROM public.pengguna p
  WHERE p.auth_user_id = auth.uid()
    AND p.status_aktif = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_guru_id()
RETURNS INT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT g.id_guru
  FROM public.guru g
  JOIN public.pengguna p ON p.id_pengguna = g.id_pengguna
  WHERE p.auth_user_id = auth.uid()
    AND p.status_aktif = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_guru_teaches_kelas(p_id_kelas INT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_id_guru INT := public.current_guru_id();
  v_found BOOLEAN := FALSE;
BEGIN
  IF v_id_guru IS NULL OR p_id_kelas IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Cek relasi utama multi-guru (`guru_kelas`) bila tabel tersedia
  IF to_regclass('public.guru_kelas') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.guru_kelas WHERE id_guru = $1 AND id_kelas = $2)'
      INTO v_found
      USING v_id_guru, p_id_kelas;
    IF v_found THEN
      RETURN TRUE;
    END IF;
  END IF;

  -- Fallback kolom legacy `kelas.id_guru`
  RETURN EXISTS (
    SELECT 1
    FROM public.kelas k
    WHERE k.id_kelas = p_id_kelas
      AND k.id_guru = v_id_guru
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.current_guru_teaches_anak(p_id_anak INT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.anak a
    WHERE a.id_anak = p_id_anak
      AND public.current_guru_teaches_kelas(a.id_kelas)
  );
$$;

GRANT EXECUTE ON FUNCTION
  public.current_user_peran(),
  public.current_user_id_pengguna(),
  public.current_guru_id(),
  public.current_guru_teaches_kelas(INT),
  public.current_guru_teaches_anak(INT)
TO authenticated, service_role;

-- Pastikan semua akun Auth terhubung ke auth_user_id terlebih dahulu
UPDATE public.pengguna p
SET auth_user_id = u.id
FROM auth.users u
WHERE LOWER(p.email) = LOWER(u.email)
  AND (p.auth_user_id IS NULL OR p.auth_user_id <> u.id);

-- ============================================================================
-- 2. TABEL PENGGUNA (Baca: diri sendiri / Operator / Kepala; Tulis: HANYA Operator)
-- ============================================================================
ALTER TABLE public.pengguna ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pengguna_authenticated_all" ON public.pengguna;
DROP POLICY IF EXISTS "pengguna_baca_sendiri_atau_admin" ON public.pengguna;
DROP POLICY IF EXISTS "pengguna_operator_all" ON public.pengguna;
DROP POLICY IF EXISTS "pengguna_select_strict" ON public.pengguna;
DROP POLICY IF EXISTS "pengguna_write_operator_only" ON public.pengguna;

CREATE POLICY "pengguna_select_strict" ON public.pengguna
  FOR SELECT TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR public.current_user_peran() IN ('operator', 'kepala_paud')
  );

CREATE POLICY "pengguna_write_operator_only" ON public.pengguna
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

-- ============================================================================
-- 3. DATA MASTER (guru, kelas, kurikulum, periode: Baca semua aktif; Tulis HANYA Operator)
-- ============================================================================
ALTER TABLE public.guru ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "guru_authenticated_all" ON public.guru;
DROP POLICY IF EXISTS "guru_authenticated_select" ON public.guru;
DROP POLICY IF EXISTS "guru_operator_all" ON public.guru;
DROP POLICY IF EXISTS "guru_select_active" ON public.guru;
DROP POLICY IF EXISTS "guru_write_operator_only" ON public.guru;

CREATE POLICY "guru_select_active" ON public.guru
  FOR SELECT TO authenticated
  USING (public.current_user_peran() IS NOT NULL);

CREATE POLICY "guru_write_operator_only" ON public.guru
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

ALTER TABLE public.kelas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "kelas_authenticated_all" ON public.kelas;
DROP POLICY IF EXISTS "kelas_authenticated_select" ON public.kelas;
DROP POLICY IF EXISTS "kelas_operator_all" ON public.kelas;
DROP POLICY IF EXISTS "kelas_select_active" ON public.kelas;
DROP POLICY IF EXISTS "kelas_write_operator_only" ON public.kelas;

CREATE POLICY "kelas_select_active" ON public.kelas
  FOR SELECT TO authenticated
  USING (public.current_user_peran() IS NOT NULL);

CREATE POLICY "kelas_write_operator_only" ON public.kelas
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

DO $$
BEGIN
  IF to_regclass('public.guru_kelas') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.guru_kelas ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "guru_kelas_authenticated_all" ON public.guru_kelas';
    EXECUTE 'DROP POLICY IF EXISTS "guru_kelas_select_active" ON public.guru_kelas';
    EXECUTE 'DROP POLICY IF EXISTS "guru_kelas_write_operator_only" ON public.guru_kelas';
    EXECUTE 'CREATE POLICY "guru_kelas_select_active" ON public.guru_kelas FOR SELECT TO authenticated USING (public.current_user_peran() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "guru_kelas_write_operator_only" ON public.guru_kelas FOR ALL TO authenticated USING (public.current_user_peran() = ''operator'') WITH CHECK (public.current_user_peran() = ''operator'')';
  END IF;
END $$;

-- Tabel Kurikulum & Periode
ALTER TABLE public.aspek_perkembangan ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "aspek_authenticated_all" ON public.aspek_perkembangan;
DROP POLICY IF EXISTS "kurikulum_aspek_operator_all" ON public.aspek_perkembangan;
DROP POLICY IF EXISTS "aspek_select_active" ON public.aspek_perkembangan;
DROP POLICY IF EXISTS "aspek_write_operator_only" ON public.aspek_perkembangan;

CREATE POLICY "aspek_select_active" ON public.aspek_perkembangan
  FOR SELECT TO authenticated
  USING (public.current_user_peran() IS NOT NULL);

CREATE POLICY "aspek_write_operator_only" ON public.aspek_perkembangan
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

ALTER TABLE public.indikator ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "indikator_authenticated_all" ON public.indikator;
DROP POLICY IF EXISTS "kurikulum_indikator_operator_all" ON public.indikator;
DROP POLICY IF EXISTS "indikator_select_active" ON public.indikator;
DROP POLICY IF EXISTS "indikator_write_operator_only" ON public.indikator;

CREATE POLICY "indikator_select_active" ON public.indikator
  FOR SELECT TO authenticated
  USING (public.current_user_peran() IS NOT NULL);

CREATE POLICY "indikator_write_operator_only" ON public.indikator
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

ALTER TABLE public.templat_narasi ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "templat_authenticated_all" ON public.templat_narasi;
DROP POLICY IF EXISTS "kurikulum_templat_operator_all" ON public.templat_narasi;
DROP POLICY IF EXISTS "templat_select_active" ON public.templat_narasi;
DROP POLICY IF EXISTS "templat_write_operator_only" ON public.templat_narasi;

CREATE POLICY "templat_select_active" ON public.templat_narasi
  FOR SELECT TO authenticated
  USING (public.current_user_peran() IS NOT NULL);

CREATE POLICY "templat_write_operator_only" ON public.templat_narasi
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

DO $$
BEGIN
  IF to_regclass('public.templat_anekdot') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.templat_anekdot ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "templat_anekdot_authenticated_all" ON public.templat_anekdot';
    EXECUTE 'DROP POLICY IF EXISTS "templat_anekdot_select_active" ON public.templat_anekdot';
    EXECUTE 'DROP POLICY IF EXISTS "templat_anekdot_write_operator_only" ON public.templat_anekdot';
    EXECUTE 'CREATE POLICY "templat_anekdot_select_active" ON public.templat_anekdot FOR SELECT TO authenticated USING (public.current_user_peran() IS NOT NULL)';
    EXECUTE 'CREATE POLICY "templat_anekdot_write_operator_only" ON public.templat_anekdot FOR ALL TO authenticated USING (public.current_user_peran() = ''operator'') WITH CHECK (public.current_user_peran() = ''operator'')';
  END IF;
END $$;

ALTER TABLE public.periode_penilaian ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "periode_authenticated_all" ON public.periode_penilaian;
DROP POLICY IF EXISTS "periode_operator_all" ON public.periode_penilaian;
DROP POLICY IF EXISTS "periode_select_active" ON public.periode_penilaian;
DROP POLICY IF EXISTS "periode_write_operator_only" ON public.periode_penilaian;

CREATE POLICY "periode_select_active" ON public.periode_penilaian
  FOR SELECT TO authenticated
  USING (public.current_user_peran() IS NOT NULL);

CREATE POLICY "periode_write_operator_only" ON public.periode_penilaian
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

-- ============================================================================
-- 4. TABEL ANAK (Isolasi per kelas untuk Guru; Baca semua untuk Kepala/Operator; Tulis HANYA Operator)
-- ============================================================================
ALTER TABLE public.anak ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anak_authenticated_all" ON public.anak;
DROP POLICY IF EXISTS "anak_authenticated_select" ON public.anak;
DROP POLICY IF EXISTS "anak_operator_all" ON public.anak;
DROP POLICY IF EXISTS "anak_select_scoped" ON public.anak;
DROP POLICY IF EXISTS "anak_write_operator_only" ON public.anak;

CREATE POLICY "anak_select_scoped" ON public.anak
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() IN ('operator', 'kepala_paud')
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_kelas(id_kelas)
    )
  );

CREATE POLICY "anak_write_operator_only" ON public.anak
  FOR ALL TO authenticated
  USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

-- ============================================================================
-- 5. TRANSAKSI HARIAN GURU (Isolasi per kelas/siswa untuk Guru; Kepala PAUD read-only)
-- ============================================================================
ALTER TABLE public.kegiatan_pembelajaran ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "kegiatan_authenticated_all" ON public.kegiatan_pembelajaran;
DROP POLICY IF EXISTS "kegiatan_select_scoped" ON public.kegiatan_pembelajaran;
DROP POLICY IF EXISTS "kegiatan_write_scoped" ON public.kegiatan_pembelajaran;

CREATE POLICY "kegiatan_select_scoped" ON public.kegiatan_pembelajaran
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() IN ('operator', 'kepala_paud')
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_kelas(id_kelas)
    )
  );

CREATE POLICY "kegiatan_write_scoped" ON public.kegiatan_pembelajaran
  FOR ALL TO authenticated
  USING (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_kelas(id_kelas)
    )
  )
  WITH CHECK (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_kelas(id_kelas)
    )
  );

ALTER TABLE public.peserta_kegiatan ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "peserta_authenticated_all" ON public.peserta_kegiatan;
DROP POLICY IF EXISTS "peserta_select_scoped" ON public.peserta_kegiatan;
DROP POLICY IF EXISTS "peserta_write_scoped" ON public.peserta_kegiatan;

CREATE POLICY "peserta_select_scoped" ON public.peserta_kegiatan
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() IN ('operator', 'kepala_paud')
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_anak(id_anak)
    )
  );

CREATE POLICY "peserta_write_scoped" ON public.peserta_kegiatan
  FOR ALL TO authenticated
  USING (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_anak(id_anak)
    )
  )
  WITH CHECK (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_anak(id_anak)
    )
  );

ALTER TABLE public.observasi ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "observasi_authenticated_all" ON public.observasi;
DROP POLICY IF EXISTS "observasi_select_scoped" ON public.observasi;
DROP POLICY IF EXISTS "observasi_write_scoped" ON public.observasi;

CREATE POLICY "observasi_select_scoped" ON public.observasi
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() IN ('operator', 'kepala_paud')
    OR (
      public.current_user_peran() = 'guru'
      AND EXISTS (
        SELECT 1
        FROM public.peserta_kegiatan pk
        WHERE pk.id_peserta = observasi.id_peserta
          AND public.current_guru_teaches_anak(pk.id_anak)
      )
    )
  );

CREATE POLICY "observasi_write_scoped" ON public.observasi
  FOR ALL TO authenticated
  USING (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND EXISTS (
        SELECT 1
        FROM public.peserta_kegiatan pk
        WHERE pk.id_peserta = observasi.id_peserta
          AND public.current_guru_teaches_anak(pk.id_anak)
      )
    )
  )
  WITH CHECK (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND EXISTS (
        SELECT 1
        FROM public.peserta_kegiatan pk
        WHERE pk.id_peserta = observasi.id_peserta
          AND public.current_guru_teaches_anak(pk.id_anak)
      )
    )
  );

ALTER TABLE public.catatan_anekdot ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anekdot_authenticated_all" ON public.catatan_anekdot;
DROP POLICY IF EXISTS "anekdot_select_scoped" ON public.catatan_anekdot;
DROP POLICY IF EXISTS "anekdot_write_scoped" ON public.catatan_anekdot;

CREATE POLICY "anekdot_select_scoped" ON public.catatan_anekdot
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() IN ('operator', 'kepala_paud')
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_anak(id_anak)
    )
  );

CREATE POLICY "anekdot_write_scoped" ON public.catatan_anekdot
  FOR ALL TO authenticated
  USING (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_anak(id_anak)
    )
  )
  WITH CHECK (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND public.current_guru_teaches_anak(id_anak)
    )
  );

ALTER TABLE public.hasil_karya ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "hasil_karya_authenticated_all" ON public.hasil_karya;
DROP POLICY IF EXISTS "hasil_karya_select_scoped" ON public.hasil_karya;
DROP POLICY IF EXISTS "hasil_karya_write_scoped" ON public.hasil_karya;

CREATE POLICY "hasil_karya_select_scoped" ON public.hasil_karya
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() IN ('operator', 'kepala_paud')
    OR (
      public.current_user_peran() = 'guru'
      AND EXISTS (
        SELECT 1
        FROM public.peserta_kegiatan pk
        WHERE pk.id_peserta = hasil_karya.id_peserta
          AND public.current_guru_teaches_anak(pk.id_anak)
      )
    )
  );

CREATE POLICY "hasil_karya_write_scoped" ON public.hasil_karya
  FOR ALL TO authenticated
  USING (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND EXISTS (
        SELECT 1
        FROM public.peserta_kegiatan pk
        WHERE pk.id_peserta = hasil_karya.id_peserta
          AND public.current_guru_teaches_anak(pk.id_anak)
      )
    )
  )
  WITH CHECK (
    public.current_user_peran() = 'operator'
    OR (
      public.current_user_peran() = 'guru'
      AND EXISTS (
        SELECT 1
        FROM public.peserta_kegiatan pk
        WHERE pk.id_peserta = hasil_karya.id_peserta
          AND public.current_guru_teaches_anak(pk.id_anak)
      )
    )
  );

-- ============================================================================
-- 6. RAPOR NARATIF & DETAIL RAPOR
--    - Operator & Kepala PAUD: akses penuh (Kepala PAUD menyetujui / revisi)
--    - Guru: hanya anak di kelasnya, dan DILARANG menyetujui rapor sendiri (`disetujui`)
-- ============================================================================
ALTER TABLE public.rapor_naratif ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rapor_authenticated_all" ON public.rapor_naratif;
DROP POLICY IF EXISTS "rapor_admin_all" ON public.rapor_naratif;
DROP POLICY IF EXISTS "rapor_guru_select" ON public.rapor_naratif;
DROP POLICY IF EXISTS "rapor_guru_insert" ON public.rapor_naratif;
DROP POLICY IF EXISTS "rapor_guru_update" ON public.rapor_naratif;

CREATE POLICY "rapor_admin_all" ON public.rapor_naratif
  FOR ALL TO authenticated
  USING (public.current_user_peran() IN ('operator', 'kepala_paud'))
  WITH CHECK (public.current_user_peran() IN ('operator', 'kepala_paud'));

CREATE POLICY "rapor_guru_select" ON public.rapor_naratif
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() = 'guru'
    AND public.current_guru_teaches_anak(id_anak)
  );

CREATE POLICY "rapor_guru_insert" ON public.rapor_naratif
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_peran() = 'guru'
    AND public.current_guru_teaches_anak(id_anak)
    AND status::TEXT IN ('draf', 'diajukan')
  );

CREATE POLICY "rapor_guru_update" ON public.rapor_naratif
  FOR UPDATE TO authenticated
  USING (
    public.current_user_peran() = 'guru'
    AND public.current_guru_teaches_anak(id_anak)
    AND status::TEXT IN ('draf', 'diajukan')
  )
  WITH CHECK (
    public.current_user_peran() = 'guru'
    AND public.current_guru_teaches_anak(id_anak)
    AND status::TEXT IN ('draf', 'diajukan')
  );

ALTER TABLE public.detail_rapor ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "detail_rapor_authenticated_all" ON public.detail_rapor;
DROP POLICY IF EXISTS "detail_rapor_admin_all" ON public.detail_rapor;
DROP POLICY IF EXISTS "detail_rapor_guru_select" ON public.detail_rapor;
DROP POLICY IF EXISTS "detail_rapor_guru_write" ON public.detail_rapor;

CREATE POLICY "detail_rapor_admin_all" ON public.detail_rapor
  FOR ALL TO authenticated
  USING (public.current_user_peran() IN ('operator', 'kepala_paud'))
  WITH CHECK (public.current_user_peran() IN ('operator', 'kepala_paud'));

CREATE POLICY "detail_rapor_guru_select" ON public.detail_rapor
  FOR SELECT TO authenticated
  USING (
    public.current_user_peran() = 'guru'
    AND EXISTS (
      SELECT 1
      FROM public.rapor_naratif r
      WHERE r.id_rapor = detail_rapor.id_rapor
        AND public.current_guru_teaches_anak(r.id_anak)
    )
  );

CREATE POLICY "detail_rapor_guru_write" ON public.detail_rapor
  FOR ALL TO authenticated
  USING (
    public.current_user_peran() = 'guru'
    AND EXISTS (
      SELECT 1
      FROM public.rapor_naratif r
      WHERE r.id_rapor = detail_rapor.id_rapor
        AND public.current_guru_teaches_anak(r.id_anak)
        AND r.status::TEXT IN ('draf', 'diajukan')
    )
  )
  WITH CHECK (
    public.current_user_peran() = 'guru'
    AND EXISTS (
      SELECT 1
      FROM public.rapor_naratif r
      WHERE r.id_rapor = detail_rapor.id_rapor
        AND public.current_guru_teaches_anak(r.id_anak)
        AND r.status::TEXT IN ('draf', 'diajukan')
    )
  );

-- ============================================================================
-- 7. NOTIFIKASI DIBACA (Hanya milik akun sendiri yang aktif)
-- ============================================================================
DO $$
BEGIN
  IF to_regclass('public.notifikasi_dibaca') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.notifikasi_dibaca ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "notifikasi_dibaca_authenticated_all" ON public.notifikasi_dibaca';
    EXECUTE 'DROP POLICY IF EXISTS "notifikasi_dibaca_own_only" ON public.notifikasi_dibaca';
    EXECUTE 'CREATE POLICY "notifikasi_dibaca_own_only" ON public.notifikasi_dibaca FOR ALL TO authenticated USING (id_pengguna = public.current_user_id_pengguna()) WITH CHECK (id_pengguna = public.current_user_id_pengguna())';
  END IF;
END $$;

-- ============================================================================
-- 8. STORAGE BUCKET PRIVATE `ttd-resmi` (KHUSUS TTD KEPALA PAUD) & HARDENING `hasil-karya`
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('ttd-resmi', 'ttd-resmi', FALSE)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

DROP POLICY IF EXISTS "ttd_resmi_select_active" ON storage.objects;
CREATE POLICY "ttd_resmi_select_active" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'ttd-resmi'
    AND public.current_user_peran() IS NOT NULL
  );

DROP POLICY IF EXISTS "ttd_resmi_write_kepala_only" ON storage.objects;
CREATE POLICY "ttd_resmi_write_kepala_only" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'ttd-resmi'
    AND public.current_user_peran() IN ('kepala_paud', 'operator')
  );

DROP POLICY IF EXISTS "ttd_resmi_update_kepala_only" ON storage.objects;
CREATE POLICY "ttd_resmi_update_kepala_only" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'ttd-resmi'
    AND public.current_user_peran() IN ('kepala_paud', 'operator')
  );

DROP POLICY IF EXISTS "ttd_resmi_delete_kepala_only" ON storage.objects;
CREATE POLICY "ttd_resmi_delete_kepala_only" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'ttd-resmi'
    AND public.current_user_peran() IN ('kepala_paud', 'operator')
  );

-- Perketat `hasil-karya`: hanya akun aktif yang bisa tulis/hapus (akun nonaktif diblokir)
DROP POLICY IF EXISTS "hasil_karya_storage_select" ON storage.objects;
CREATE POLICY "hasil_karya_storage_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'hasil-karya'
    AND public.current_user_peran() IS NOT NULL
  );

DROP POLICY IF EXISTS "hasil_karya_storage_insert" ON storage.objects;
CREATE POLICY "hasil_karya_storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'hasil-karya'
    AND public.current_user_peran() IN ('guru', 'operator')
  );

DROP POLICY IF EXISTS "hasil_karya_storage_update" ON storage.objects;
CREATE POLICY "hasil_karya_storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'hasil-karya'
    AND public.current_user_peran() IN ('guru', 'operator')
  );

DROP POLICY IF EXISTS "hasil_karya_storage_delete" ON storage.objects;
CREATE POLICY "hasil_karya_storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'hasil-karya'
    AND public.current_user_peran() IN ('guru', 'operator')
  );
