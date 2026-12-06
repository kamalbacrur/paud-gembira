-- ============================================================================
-- MIGRASI KOLOM: anak.nomor_induk -> anak.nisn (PAUD Gembira RW 06)
-- Aman dijalankan berulang kali (idempoten) di Supabase SQL Editor.
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'anak'
      AND column_name = 'nomor_induk'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'anak'
      AND column_name = 'nisn'
  ) THEN
    ALTER TABLE public.anak RENAME COLUMN nomor_induk TO nisn;
  END IF;
END $$;

-- Perbarui fungsi RPC Portofolio Orang Tua agar membaca kolom anak.nisn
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

GRANT EXECUTE ON FUNCTION public.verify_portofolio_ortu(INT, DATE) TO anon, authenticated, service_role;
