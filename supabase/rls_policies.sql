-- ============================================================================
-- PAUD Gembira RW 06 — Row Level Security (RLS) & Storage Policies Lengkap
-- Jalankan sekali di Supabase SQL Editor setelah schema.sql dan seed.sql
-- ============================================================================

-- 1. Pastikan fungsi helper peran aktif
CREATE OR REPLACE FUNCTION public.current_user_peran()
RETURNS peran_pengguna AS $$
  SELECT peran FROM public.pengguna
  WHERE auth_user_id = auth.uid() AND status_aktif = TRUE
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 2. Kebijakan Tabel Master (Baca untuk semua pengguna terautentikasi, tulis untuk Operator/Kepala)
DROP POLICY IF EXISTS "guru_authenticated_select" ON public.guru;
CREATE POLICY "guru_authenticated_select" ON public.guru
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "guru_operator_all" ON public.guru;
CREATE POLICY "guru_operator_all" ON public.guru
  FOR ALL USING (public.current_user_peran() IN ('operator', 'kepala_paud'))
  WITH CHECK (public.current_user_peran() IN ('operator', 'kepala_paud'));

DROP POLICY IF EXISTS "kelas_authenticated_select" ON public.kelas;
CREATE POLICY "kelas_authenticated_select" ON public.kelas
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "kelas_operator_all" ON public.kelas;
CREATE POLICY "kelas_operator_all" ON public.kelas
  FOR ALL USING (public.current_user_peran() IN ('operator', 'kepala_paud'))
  WITH CHECK (public.current_user_peran() IN ('operator', 'kepala_paud'));

DROP POLICY IF EXISTS "anak_authenticated_select" ON public.anak;
CREATE POLICY "anak_authenticated_select" ON public.anak
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "anak_operator_all" ON public.anak;
CREATE POLICY "anak_operator_all" ON public.anak
  FOR ALL USING (public.current_user_peran() IN ('operator', 'kepala_paud'))
  WITH CHECK (public.current_user_peran() IN ('operator', 'kepala_paud'));

DROP POLICY IF EXISTS "pengguna_operator_all" ON public.pengguna;
CREATE POLICY "pengguna_operator_all" ON public.pengguna
  FOR ALL USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

DROP POLICY IF EXISTS "kurikulum_aspek_operator_all" ON public.aspek_perkembangan;
CREATE POLICY "kurikulum_aspek_operator_all" ON public.aspek_perkembangan
  FOR ALL USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

DROP POLICY IF EXISTS "kurikulum_indikator_operator_all" ON public.indikator;
CREATE POLICY "kurikulum_indikator_operator_all" ON public.indikator
  FOR ALL USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

DROP POLICY IF EXISTS "kurikulum_templat_operator_all" ON public.templat_narasi;
CREATE POLICY "kurikulum_templat_operator_all" ON public.templat_narasi
  FOR ALL USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

DROP POLICY IF EXISTS "periode_operator_all" ON public.periode_penilaian;
CREATE POLICY "periode_operator_all" ON public.periode_penilaian
  FOR ALL USING (public.current_user_peran() = 'operator')
  WITH CHECK (public.current_user_peran() = 'operator');

-- 3. Kebijakan Tabel Transaksi Harian Guru (Guru, Kepala PAUD, Operator)
DROP POLICY IF EXISTS "kegiatan_authenticated_all" ON public.kegiatan_pembelajaran;
CREATE POLICY "kegiatan_authenticated_all" ON public.kegiatan_pembelajaran
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "peserta_authenticated_all" ON public.peserta_kegiatan;
CREATE POLICY "peserta_authenticated_all" ON public.peserta_kegiatan
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "observasi_authenticated_all" ON public.observasi;
CREATE POLICY "observasi_authenticated_all" ON public.observasi
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "anekdot_authenticated_all" ON public.catatan_anekdot;
CREATE POLICY "anekdot_authenticated_all" ON public.catatan_anekdot
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "hasil_karya_authenticated_all" ON public.hasil_karya;
CREATE POLICY "hasil_karya_authenticated_all" ON public.hasil_karya
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- 4. Kebijakan Tabel Rapor Naratif & Detail Rapor
DROP POLICY IF EXISTS "rapor_authenticated_all" ON public.rapor_naratif;
CREATE POLICY "rapor_authenticated_all" ON public.rapor_naratif
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "detail_rapor_authenticated_all" ON public.detail_rapor;
CREATE POLICY "detail_rapor_authenticated_all" ON public.detail_rapor
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- 5. Kebijakan Storage Bucket 'hasil-karya' (Foto & PDF hasil karya anak)
INSERT INTO storage.buckets (id, name, public)
VALUES ('hasil-karya', 'hasil-karya', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "hasil_karya_storage_select" ON storage.objects;
CREATE POLICY "hasil_karya_storage_select" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'hasil-karya' AND auth.role() = 'authenticated'
  );

DROP POLICY IF EXISTS "hasil_karya_storage_insert" ON storage.objects;
CREATE POLICY "hasil_karya_storage_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'hasil-karya' AND auth.role() = 'authenticated'
  );

DROP POLICY IF EXISTS "hasil_karya_storage_delete" ON storage.objects;
CREATE POLICY "hasil_karya_storage_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'hasil-karya' AND auth.role() = 'authenticated'
  );

-- 6. Hubungkan otomatis akun Supabase Auth ke tabel public.pengguna berdasarkan email
UPDATE public.pengguna p
SET auth_user_id = u.id
FROM auth.users u
WHERE p.email = u.email
  AND (p.auth_user_id IS NULL OR p.auth_user_id <> u.id);
