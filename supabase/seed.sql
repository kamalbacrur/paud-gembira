-- ============================================================================
-- PAUD Gembira RW 06 — Data Awal (Seed Data)
-- Jalankan file ini di Supabase SQL Editor SETELAH menjalankan schema.sql
-- ============================================================================

-- 1. Periode Penilaian Aktif
INSERT INTO periode_penilaian (tahun_ajaran, semester, tanggal_mulai, tanggal_selesai, status)
VALUES
  ('2026/2027', '1', '2026-07-13', '2026-12-20', 'aktif'),
  ('2025/2026', '2', '2026-01-05', '2026-06-20', 'selesai')
ON CONFLICT (tahun_ajaran, semester) DO NOTHING;

-- 2. Aspek Perkembangan (6 Aspek PAUD)
INSERT INTO aspek_perkembangan (nama_aspek, deskripsi)
VALUES
  ('Nilai Agama & Budi Pekerti', 'Pembiasaan ibadah, sikap syukur, sopan santun, dan kepedulian.'),
  ('Fisik-Motorik', 'Koordinasi motorik kasar, motorik halus, dan kesehatan jasmani.'),
  ('Kognitif', 'Mengenal warna, bentuk, pola, berhitung awal, dan pemecahan masalah.'),
  ('Bahasa', 'Menyimak, berbicara, bercerita runtut, dan keaksaraan awal.'),
  ('Sosial-Emosional', 'Mengelola emosi, kemandirian, empati, dan kerja sama dengan teman.'),
  ('Seni', 'Ekspresi seni rupa, musik, gerak, dan apresiasi karya.')
ON CONFLICT (nama_aspek) DO NOTHING;

-- 3. Indikator Awal
INSERT INTO indikator (id_aspek, kode_indikator, deskripsi_indikator)
SELECT id_aspek, 'NAM-01', 'Berdoa sebelum dan sesudah kegiatan tanpa diingatkan'
FROM aspek_perkembangan WHERE nama_aspek = 'Nilai Agama & Budi Pekerti'
ON CONFLICT (kode_indikator) DO NOTHING;

INSERT INTO indikator (id_aspek, kode_indikator, deskripsi_indikator)
SELECT id_aspek, 'KOG-01', 'Mengenal warna dasar dan mengelompokkan benda sesuai warna'
FROM aspek_perkembangan WHERE nama_aspek = 'Kognitif'
ON CONFLICT (kode_indikator) DO NOTHING;

INSERT INTO indikator (id_aspek, kode_indikator, deskripsi_indikator)
SELECT id_aspek, 'BHS-01', 'Menceritakan kembali pengalaman atau hasil karya sendiri'
FROM aspek_perkembangan WHERE nama_aspek = 'Bahasa'
ON CONFLICT (kode_indikator) DO NOTHING;

INSERT INTO indikator (id_aspek, kode_indikator, deskripsi_indikator)
SELECT id_aspek, 'SOS-01', 'Menunjukkan sikap berbagi dan membantu teman saat bermain'
FROM aspek_perkembangan WHERE nama_aspek = 'Sosial-Emosional'
ON CONFLICT (kode_indikator) DO NOTHING;

INSERT INTO indikator (id_aspek, kode_indikator, deskripsi_indikator)
SELECT id_aspek, 'SEN-01', 'Mengeksplorasi pencampuran warna primer melalui lukis jari'
FROM aspek_perkembangan WHERE nama_aspek = 'Seni'
ON CONFLICT (kode_indikator) DO NOTHING;

-- 4. Templat Narasi Otomatis
INSERT INTO templat_narasi (id_aspek, capaian, kalimat_templat)
SELECT id_aspek, 'BSH', '{nama_anak} terbiasa berdoa sebelum dan sesudah kegiatan tanpa diingatkan serta bersikap ramah kepada guru dan teman.'
FROM aspek_perkembangan WHERE nama_aspek = 'Nilai Agama & Budi Pekerti'
ON CONFLICT (id_aspek, capaian) DO NOTHING;

INSERT INTO templat_narasi (id_aspek, capaian, kalimat_templat)
SELECT id_aspek, 'BSH', '{nama_anak} mampu mengenal warna dasar, mengelompokkan benda sesuai bentuk, dan menyusun pola sederhana secara mandiri.'
FROM aspek_perkembangan WHERE nama_aspek = 'Kognitif'
ON CONFLICT (id_aspek, capaian) DO NOTHING;

INSERT INTO templat_narasi (id_aspek, capaian, kalimat_templat)
SELECT id_aspek, 'BSB', '{nama_anak} menunjukkan kepedulian tinggi terhadap teman, sigap membantu, dan mampu mengelola perasaannya dengan sangat baik.'
FROM aspek_perkembangan WHERE nama_aspek = 'Sosial-Emosional'
ON CONFLICT (id_aspek, capaian) DO NOTHING;

-- 5. Pengguna & Guru Demo (hubungkan auth_user_id setelah membuat akun di Supabase Auth)
INSERT INTO pengguna (username, email, peran, status_aktif)
VALUES
  ('operator', 'operator@paudgembira.sch.id', 'operator', TRUE),
  ('bu.sari', 'sari.wulandari@paudgembira.sch.id', 'kepala_paud', TRUE),
  ('bu.rina', 'rina.pratiwi@paudgembira.sch.id', 'guru', TRUE)
ON CONFLICT (username) DO NOTHING;

INSERT INTO guru (id_pengguna, nip, nama_guru, no_telepon)
SELECT id_pengguna, '19890412 201503 2 001', 'Rina Pratiwi', '081234567891'
FROM pengguna WHERE username = 'bu.rina'
ON CONFLICT (id_pengguna) DO NOTHING;

-- 6. Kelas A & Contoh Anak
INSERT INTO kelas (id_guru, nama_kelas, tahun_ajaran)
SELECT g.id_guru, 'Kelas A', '2026/2027'
FROM guru g
JOIN pengguna p ON p.id_pengguna = g.id_pengguna
WHERE p.username = 'bu.rina'
  AND NOT EXISTS (SELECT 1 FROM kelas WHERE nama_kelas = 'Kelas A' AND tahun_ajaran = '2026/2027');

INSERT INTO anak (id_kelas, nomor_induk, nama_anak, tanggal_lahir, jenis_kelamin, nama_orang_tua, no_telepon_orang_tua, alamat)
SELECT k.id_kelas, v.nomor_induk, v.nama_anak, v.tanggal_lahir::DATE, v.jk::jenis_kelamin_enum, v.ortu, v.hp, v.alamat
FROM kelas k
CROSS JOIN (
  VALUES
    ('2026001', 'Alya Putri', '2021-03-14', 'Perempuan', 'Ibu Nur Aini', '081234564521', 'RW 06 Blok A No. 12'),
    ('2026002', 'Bima Saputra', '2021-06-22', 'Laki-Laki', 'Bapak Hendra Saputra', '081344228810', 'RW 06 Blok B No. 04'),
    ('2026003', 'Citra Lestari', '2022-01-08', 'Perempuan', 'Ibu Ratna Lestari', '085711092309', 'RW 06 Blok C No. 07'),
    ('2026004', 'Dimas Pratama', '2021-05-19', 'Laki-Laki', 'Bapak Budi Pratama', '081288773321', 'RW 06 Blok A No. 19')
) AS v(nomor_induk, nama_anak, tanggal_lahir, jk, ortu, hp, alamat)
WHERE k.nama_kelas = 'Kelas A' AND k.tahun_ajaran = '2026/2027'
ON CONFLICT (nomor_induk) DO NOTHING;
