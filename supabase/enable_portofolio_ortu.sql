-- ============================================================================
-- PAUD Gembira RW 06 — AKSES PORTOFOLIO DIGITAL ORANG TUA (QR / LINK + VERIFIKASI TGL LAHIR)
-- ============================================================================
-- JALANKAN SEKALI DI SUPABASE -> SQL EDITOR -> NEW QUERY -> RUN
-- Tujuan:
--   1. Orang tua dapat membuka link / scan QR Portofolio Hasil Karya tanpa login akun,
--      TETAPI wajib memverifikasi Tanggal Lahir Anak terlebih dahulu agar privasi aman.
--   2. Tabel utama (anak, hasil_karya, rapor_naratif) TETAP terlindungi RLS.
--   3. Hanya berkas gambar yang path acaknya dikembalikan setelah Tanggal Lahir cocok
--      yang dapat dimuat di galeri HP orang tua.
-- ============================================================================

-- 1. Pastikan bucket 'hasil-karya' mengizinkan pemuatan URL gambar terverifikasi di HP orang tua
--    (Catatan: RLS SELECT pada storage.objects tetap khusus authenticated sehingga publik TIDAK BISA
--     melakukan listing daftar file di bucket).
INSERT INTO storage.buckets (id, name, public)
VALUES ('hasil-karya', 'hasil-karya', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

-- 2. Fungsi Header Ringkas (sebelum verifikasi Tanggal Lahir — tidak membocorkan data sensitif)
CREATE OR REPLACE FUNCTION public.get_portofolio_anak_header(p_id_anak INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nama TEXT;
  v_kelas TEXT;
  v_total INT;
  v_panggilan TEXT;
BEGIN
  SELECT a.nama_anak, COALESCE(k.nama_kelas, 'PAUD Gembira')
    INTO v_nama, v_kelas
  FROM public.anak a
  LEFT JOIN public.kelas k ON k.id_kelas = a.id_kelas
  WHERE a.id_anak = p_id_anak;

  IF v_nama IS NULL THEN
    RETURN jsonb_build_object('found', FALSE);
  END IF;

  SELECT COUNT(*)::INT
    INTO v_total
  FROM public.hasil_karya hk
  JOIN public.peserta_kegiatan pk ON pk.id_peserta = hk.id_peserta
  WHERE pk.id_anak = p_id_anak;

  v_panggilan := split_part(trim(v_nama), ' ', 1);

  RETURN jsonb_build_object(
    'found', TRUE,
    'id_anak', p_id_anak,
    'nama_panggilan', v_panggilan,
    'nama_kelas', v_kelas,
    'total_karya', COALESCE(v_total, 0)
  );
END;
$$;

-- 3. Fungsi Verifikasi Tanggal Lahir Anak & Ambil Daftar Karya Lintas Semester
CREATE OR REPLACE FUNCTION public.verify_portofolio_ortu(
  p_id_anak INT,
  p_tanggal_lahir DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_anak RECORD;
  v_karya JSONB;
BEGIN
  SELECT
    a.id_anak,
    a.nama_anak,
    a.nisn,
    a.jenis_kelamin,
    COALESCE(k.nama_kelas, 'Kelas PAUD') AS nama_kelas
  INTO v_anak
  FROM public.anak a
  LEFT JOIN public.kelas k ON k.id_kelas = a.id_kelas
  WHERE a.id_anak = p_id_anak
    AND a.tanggal_lahir = p_tanggal_lahir;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', FALSE);
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id_karya', q.id_karya,
        'judul_karya', q.judul_karya,
        'file_dokumentasi', q.file_dokumentasi,
        'keterangan', COALESCE(q.keterangan, ''),
        'tanggal_unggah', q.tanggal_unggah,
        'judul_kegiatan', COALESCE(q.judul_kegiatan, 'Kegiatan Kreatif PAUD'),
        'tema', COALESCE(q.tema, 'Hasil Karya Anak'),
        'semester', COALESCE(q.semester::TEXT, '1'),
        'tahun_ajaran', COALESCE(q.tahun_ajaran, '2026/2027')
      )
      ORDER BY q.tanggal_unggah DESC NULLS LAST, q.id_karya DESC
    ),
    '[]'::JSONB
  )
  INTO v_karya
  FROM (
    SELECT
      hk.id_karya,
      hk.judul_karya,
      hk.file_dokumentasi,
      hk.keterangan,
      hk.tanggal_unggah,
      kp.judul_kegiatan,
      kp.tema,
      pp.semester,
      pp.tahun_ajaran
    FROM public.hasil_karya hk
    JOIN public.peserta_kegiatan pk ON pk.id_peserta = hk.id_peserta
    LEFT JOIN public.kegiatan_pembelajaran kp ON kp.id_kegiatan = pk.id_kegiatan
    LEFT JOIN public.periode_penilaian pp ON pp.id_periode = kp.id_periode
    WHERE pk.id_anak = p_id_anak
  ) q;

  RETURN jsonb_build_object(
    'valid', TRUE,
    'anak', jsonb_build_object(
      'id_anak', v_anak.id_anak,
      'nama_anak', v_anak.nama_anak,
      'nisn', v_anak.nisn,
      'nomor_induk', v_anak.nisn,
      'jenis_kelamin', v_anak.jenis_kelamin,
      'nama_kelas', v_anak.nama_kelas
    ),
    'karya', v_karya
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_portofolio_anak_header(INT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_portofolio_ortu(INT, DATE) TO anon, authenticated, service_role;

-- 4. Token acak UUID non-enumerable untuk menggantikan ID anak berurutan pada URL & QR Portofolio
ALTER TABLE public.anak
  ADD COLUMN IF NOT EXISTS share_token UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS idx_anak_share_token
  ON public.anak(share_token);

CREATE OR REPLACE FUNCTION public.get_portofolio_anak_header_by_token(p_token UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id_anak INT;
BEGIN
  SELECT id_anak INTO v_id_anak
  FROM public.anak
  WHERE share_token = p_token
  LIMIT 1;

  IF v_id_anak IS NULL THEN
    RETURN jsonb_build_object('found', FALSE);
  END IF;

  RETURN public.get_portofolio_anak_header(v_id_anak);
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_portofolio_ortu_by_token(
  p_token UUID,
  p_tanggal_lahir DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id_anak INT;
BEGIN
  SELECT id_anak INTO v_id_anak
  FROM public.anak
  WHERE share_token = p_token
  LIMIT 1;

  IF v_id_anak IS NULL THEN
    RETURN jsonb_build_object('valid', FALSE);
  END IF;

  RETURN public.verify_portofolio_ortu(v_id_anak, p_tanggal_lahir);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_portofolio_anak_header_by_token(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_portofolio_ortu_by_token(UUID, DATE) TO anon, authenticated, service_role;
