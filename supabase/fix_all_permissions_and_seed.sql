-- ============================================================================
-- PAUD Gembira RW 06 — FIX PERMISSION DENIED (42501) + RLS + DATA MASTER AWAL
-- ============================================================================
-- JALANKAN FILE INI SEKALI DI SUPABASE -> SQL EDITOR -> NEW QUERY -> RUN
-- Mengatasi:
--   1. Error "permission denied for table pengguna / anak / guru / kelas"
--   2. Data hilang saat refresh karena INSERT ditolak oleh PostgreSQL GRANT
--   3. Memastikan data master kurikulum, kelas, dan 7 akun siap tersinkron
-- ============================================================================

-- 1. WAJIB: Berikan hak akses SCHEMA, TABEL, dan SEQUENCE (SERIAL ID) ke role authenticated
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO authenticated, service_role;

-- 2. Aktifkan RLS pada seluruh tabel
ALTER TABLE public.pengguna ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guru ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anak ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.periode_penilaian ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aspek_perkembangan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indikator ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templat_narasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catatan_anekdot ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kegiatan_pembelajaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.peserta_kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hasil_karya ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rapor_naratif ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detail_rapor ENABLE ROW LEVEL SECURITY;

-- 3. Bersihkan policy lama yang berpotensi konflik / rekursif pada pengguna
DROP POLICY IF EXISTS "pengguna_baca_sendiri_atau_admin" ON public.pengguna;
DROP POLICY IF EXISTS "pengguna_operator_all" ON public.pengguna;
DROP POLICY IF EXISTS "pengguna_authenticated_all" ON public.pengguna;

DROP POLICY IF EXISTS "guru_authenticated_select" ON public.guru;
DROP POLICY IF EXISTS "guru_operator_all" ON public.guru;
DROP POLICY IF EXISTS "guru_authenticated_all" ON public.guru;

DROP POLICY IF EXISTS "kelas_authenticated_select" ON public.kelas;
DROP POLICY IF EXISTS "kelas_operator_all" ON public.kelas;
DROP POLICY IF EXISTS "kelas_authenticated_all" ON public.kelas;

DROP POLICY IF EXISTS "anak_authenticated_select" ON public.anak;
DROP POLICY IF EXISTS "anak_operator_all" ON public.anak;
DROP POLICY IF EXISTS "anak_authenticated_all" ON public.anak;

DROP POLICY IF EXISTS "data_master_baca_semua_terautentikasi" ON public.aspek_perkembangan;
DROP POLICY IF EXISTS "kurikulum_aspek_operator_all" ON public.aspek_perkembangan;
DROP POLICY IF EXISTS "aspek_authenticated_all" ON public.aspek_perkembangan;

DROP POLICY IF EXISTS "indikator_baca_semua_terautentikasi" ON public.indikator;
DROP POLICY IF EXISTS "kurikulum_indikator_operator_all" ON public.indikator;
DROP POLICY IF EXISTS "indikator_authenticated_all" ON public.indikator;

DROP POLICY IF EXISTS "templat_baca_semua_terautentikasi" ON public.templat_narasi;
DROP POLICY IF EXISTS "kurikulum_templat_operator_all" ON public.templat_narasi;
DROP POLICY IF EXISTS "templat_authenticated_all" ON public.templat_narasi;

DROP POLICY IF EXISTS "periode_baca_semua_terautentikasi" ON public.periode_penilaian;
DROP POLICY IF EXISTS "periode_operator_all" ON public.periode_penilaian;
DROP POLICY IF EXISTS "periode_authenticated_all" ON public.periode_penilaian;

DROP POLICY IF EXISTS "kegiatan_authenticated_all" ON public.kegiatan_pembelajaran;
DROP POLICY IF EXISTS "peserta_authenticated_all" ON public.peserta_kegiatan;
DROP POLICY IF EXISTS "observasi_authenticated_all" ON public.observasi;
DROP POLICY IF EXISTS "anekdot_authenticated_all" ON public.catatan_anekdot;
DROP POLICY IF EXISTS "hasil_karya_authenticated_all" ON public.hasil_karya;
DROP POLICY IF EXISTS "rapor_authenticated_all" ON public.rapor_naratif;
DROP POLICY IF EXISTS "detail_rapor_authenticated_all" ON public.detail_rapor;

-- 4. Buat RLS Policy bersih (bebas rekursi) untuk semua pengguna terautentikasi
CREATE POLICY "pengguna_authenticated_all" ON public.pengguna
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "guru_authenticated_all" ON public.guru
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "kelas_authenticated_all" ON public.kelas
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "anak_authenticated_all" ON public.anak
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "periode_authenticated_all" ON public.periode_penilaian
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "aspek_authenticated_all" ON public.aspek_perkembangan
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "indikator_authenticated_all" ON public.indikator
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "templat_authenticated_all" ON public.templat_narasi
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "kegiatan_authenticated_all" ON public.kegiatan_pembelajaran
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "peserta_authenticated_all" ON public.peserta_kegiatan
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "observasi_authenticated_all" ON public.observasi
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "anekdot_authenticated_all" ON public.catatan_anekdot
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "hasil_karya_authenticated_all" ON public.hasil_karya
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "rapor_authenticated_all" ON public.rapor_naratif
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "detail_rapor_authenticated_all" ON public.detail_rapor
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 5. Storage Bucket 'hasil-karya' untuk foto karya & tanda tangan Kepala PAUD
INSERT INTO storage.buckets (id, name, public)
VALUES ('hasil-karya', 'hasil-karya', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "hasil_karya_storage_select" ON storage.objects;
CREATE POLICY "hasil_karya_storage_select" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'hasil-karya');

DROP POLICY IF EXISTS "hasil_karya_storage_insert" ON storage.objects;
CREATE POLICY "hasil_karya_storage_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'hasil-karya');

DROP POLICY IF EXISTS "hasil_karya_storage_update" ON storage.objects;
CREATE POLICY "hasil_karya_storage_update" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'hasil-karya');

DROP POLICY IF EXISTS "hasil_karya_storage_delete" ON storage.objects;
CREATE POLICY "hasil_karya_storage_delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'hasil-karya');

-- 6. Pastikan Data Master Kurikulum & Periode Awal Tersedia
INSERT INTO public.periode_penilaian (tahun_ajaran, semester, tanggal_mulai, tanggal_selesai, status)
VALUES
  ('2026/2027', '1', '2026-07-13', '2026-12-20', 'aktif'),
  ('2026/2027', '2', '2027-01-05', '2027-06-20', 'selesai')
ON CONFLICT (tahun_ajaran, semester) DO NOTHING;

INSERT INTO public.aspek_perkembangan (nama_aspek, deskripsi)
VALUES
  ('Nilai Agama & Budi Pekerti', 'Pengenalan nilai agama, doa harian, dan akhlak mulia.'),
  ('Fisik-Motorik', 'Koordinasi motorik kasar, motorik halus, dan kesehatan fisik.'),
  ('Kognitif', 'Berpikir logis, mengenal warna, bentuk, pola, dan pemecahan masalah.'),
  ('Bahasa', 'Kemampuan menyimak, mengungkapkan pendapat, dan keaksaraan awal.'),
  ('Sosial Emosional', 'Kemandirian, empati, berbagi, dan pengelolaan emosi.'),
  ('Seni', 'Ekspresi kreatif melalui karya visual, musik, dan gerak.')
ON CONFLICT (nama_aspek) DO NOTHING;

INSERT INTO public.indikator (id_aspek, kode_indikator, deskripsi_indikator)
SELECT a.id_aspek, v.kode, v.deskripsi
FROM (
  VALUES
    ('Nilai Agama & Budi Pekerti', 'NAM-01', 'Berdoa sebelum dan sesudah kegiatan'),
    ('Fisik-Motorik',              'FM-01',  'Menggunting dan melukis dengan koordinasi baik'),
    ('Kognitif',                   'KOG-01', 'Mengenal warna dasar, bentuk, dan ukuran'),
    ('Bahasa',                     'BHS-01', 'Menceritakan pengalaman atau hasil karya sendiri'),
    ('Sosial Emosional',           'SOS-01', 'Mau berbagi alat bermain dan membantu teman'),
    ('Seni',                       'SEN-01', 'Mengeksplorasi warna dan media seni secara kreatif')
) AS v(nama_aspek, kode, deskripsi)
JOIN public.aspek_perkembangan a ON a.nama_aspek = v.nama_aspek
ON CONFLICT (kode_indikator) DO NOTHING;

INSERT INTO public.templat_narasi (id_aspek, capaian, kalimat_templat)
SELECT a.id_aspek, v.capaian::capaian_enum, v.kalimat
FROM (
  VALUES
    ('Nilai Agama & Budi Pekerti', 'BSH', '{nama_anak} terbiasa berdoa sebelum dan sesudah kegiatan serta menunjukkan sikap santun kepada guru dan teman.'),
    ('Fisik-Motorik',              'BSH', '{nama_anak} mampu menggerakkan tangan dan jari dengan koordinasi yang baik saat berkegiatan.'),
    ('Kognitif',                   'BSH', '{nama_anak} mampu mengenal warna, bentuk, dan menyelesaikan permainan pemecahan masalah sederhana secara mandiri.'),
    ('Bahasa',                     'BSH', '{nama_anak} berani menceritakan pengalaman dan hasil karyanya dengan kalimat sederhana yang runtut.'),
    ('Sosial Emosional',           'BSH', '{nama_anak} senang berbagi alat bermain, mau mengantre, dan menunjukkan kepedulian kepada teman.'),
    ('Seni',                       'BSH', '{nama_anak} antusias mengekspresikan imajinasinya melalui karya gambar, warna, dan kerajinan.')
) AS v(nama_aspek, capaian, kalimat)
JOIN public.aspek_perkembangan a ON a.nama_aspek = v.nama_aspek
ON CONFLICT (id_aspek, capaian) DO NOTHING;

-- 7. Pastikan 7 Akun Resmi & 5 Guru & 3 Kelas Terdaftar dan Terhubung ke Auth
INSERT INTO public.pengguna (username, email, password, peran, status_aktif)
VALUES
  ('marsuli',   'marsuli@gmail.com',   'managed-by-supabase-auth', 'guru',        TRUE),
  ('fitri',     'fitri@gmail.com',     'managed-by-supabase-auth', 'guru',        TRUE),
  ('eka',       'eka@gmail.com',       'managed-by-supabase-auth', 'guru',        TRUE),
  ('ade',       'ade@gmail.com',       'managed-by-supabase-auth', 'guru',        TRUE),
  ('handarti',  'handarti@gmail.com',  'managed-by-supabase-auth', 'guru',        TRUE),
  ('adminpaud', 'adminpaud@gmail.com', 'managed-by-supabase-auth', 'operator',    TRUE),
  ('kepsek06',  'kepsek06@gmail.com',  'managed-by-supabase-auth', 'kepala_paud', TRUE)
ON CONFLICT (username) DO UPDATE
SET
  email = EXCLUDED.email,
  peran = EXCLUDED.peran,
  status_aktif = TRUE;

INSERT INTO public.guru (id_pengguna, nip, nama_guru, no_telepon)
SELECT p.id_pengguna, v.nip, v.nama_guru, v.no_telepon
FROM (
  VALUES
    ('marsuli',  '19890101 201501 2 001', 'Bu Marsuli',  '0812-1000-0001'),
    ('fitri',    '19900202 201601 2 002', 'Bu Fitri',    '0812-1000-0002'),
    ('eka',      '19910303 201701 2 003', 'Bu Eka',      '0812-1000-0003'),
    ('ade',      '19920404 201801 2 004', 'Bu Ade',      '0812-1000-0004'),
    ('handarti', '19930505 201901 2 005', 'Bu Handarti', '0812-1000-0005')
) AS v(username, nip, nama_guru, no_telepon)
JOIN public.pengguna p ON p.username = v.username
ON CONFLICT (id_pengguna) DO UPDATE
SET
  nama_guru = EXCLUDED.nama_guru,
  no_telepon = EXCLUDED.no_telepon;

-- Buat Kelas A, Kelas B, Kelas C jika belum ada
INSERT INTO public.kelas (id_guru, nama_kelas, tahun_ajaran)
SELECT g.id_guru, v.nama_kelas, '2026/2027'
FROM (
  VALUES
    ('Bu Marsuli', 'Kelas A'),
    ('Bu Fitri',   'Kelas B'),
    ('Bu Eka',     'Kelas C')
) AS v(nama_guru, nama_kelas)
LEFT JOIN public.guru g ON g.nama_guru = v.nama_guru
WHERE NOT EXISTS (
  SELECT 1 FROM public.kelas k WHERE k.nama_kelas = v.nama_kelas
);

-- Hubungkan otomatis auth_user_id dari auth.users
UPDATE public.pengguna p
SET auth_user_id = u.id
FROM auth.users u
WHERE LOWER(p.email) = LOWER(u.email)
  AND (p.auth_user_id IS NULL OR p.auth_user_id <> u.id);

-- Sinkronkan ulang sequence SERIAL agar tidak bentrok ID
SELECT setval(pg_get_serial_sequence('public.pengguna', 'id_pengguna'), COALESCE((SELECT MAX(id_pengguna) FROM public.pengguna), 1));
SELECT setval(pg_get_serial_sequence('public.guru', 'id_guru'), COALESCE((SELECT MAX(id_guru) FROM public.guru), 1));
SELECT setval(pg_get_serial_sequence('public.kelas', 'id_kelas'), COALESCE((SELECT MAX(id_kelas) FROM public.kelas), 1));
SELECT setval(pg_get_serial_sequence('public.anak', 'id_anak'), COALESCE((SELECT MAX(id_anak) FROM public.anak), 1));
