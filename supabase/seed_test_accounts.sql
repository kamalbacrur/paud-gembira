-- ============================================================================
-- PAUD Gembira RW 06 — Seed Akun Test Resmi (5 Guru, 1 Operator, 1 Kepala PAUD)
-- Jalankan di Supabase SQL Editor (aman dijalankan berulang / idempoten)
-- ============================================================================

-- 1. Masukkan 7 akun ke tabel public.pengguna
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

-- 2. Masukkan 5 guru ke tabel public.guru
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

-- 3. Hubungkan otomatis ke auth.users berdasarkan email (jalankan lagi jika baru buat user di Auth)
UPDATE public.pengguna p
SET auth_user_id = u.id
FROM auth.users u
WHERE LOWER(p.email) = LOWER(u.email)
  AND (p.auth_user_id IS NULL OR p.auth_user_id <> u.id);

-- 4. Cek hasil akhir (pastikan auth_user_id sudah terisi setelah user dibuat di Authentication -> Users)
SELECT username, email, peran, status_aktif, auth_user_id IS NOT NULL AS terhubung_auth
FROM public.pengguna
WHERE email IN (
  'marsuli@gmail.com',
  'fitri@gmail.com',
  'eka@gmail.com',
  'ade@gmail.com',
  'handarti@gmail.com',
  'adminpaud@gmail.com',
  'kepsek06@gmail.com'
)
ORDER BY peran, username;
