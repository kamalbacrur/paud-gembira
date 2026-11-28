-- ============================================================================
-- PAUD Gembira RW 06 — Bersihkan Data Contoh (Mulai dari 0 Siap Pakai)
-- Jalankan opsional di Supabase SQL Editor jika ingin menghapus 4 anak contoh
-- dari seed.sql sambil tetap mempertahankan:
--   • 7 akun login (pengguna) & 5 data guru
--   • Kelas A, Periode Penilaian, Aspek, Indikator, dan Templat Narasi
-- ============================================================================

DELETE FROM public.detail_rapor;
DELETE FROM public.rapor_naratif;
DELETE FROM public.hasil_karya;
DELETE FROM public.observasi;
DELETE FROM public.peserta_kegiatan;
DELETE FROM public.kegiatan_pembelajaran;
DELETE FROM public.catatan_anekdot;
DELETE FROM public.anak;

-- Hapus juga akun demo lama (@paudgembira.sch.id) jika ada, sisakan 7 akun resmi
DELETE FROM public.guru
WHERE id_pengguna IN (
  SELECT id_pengguna FROM public.pengguna
  WHERE email LIKE '%@paudgembira.sch.id'
);

DELETE FROM public.pengguna
WHERE email LIKE '%@paudgembira.sch.id';
