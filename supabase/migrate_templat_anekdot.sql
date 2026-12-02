-- ============================================================================
-- PAUD Gembira RW 06 — MIGRASI MASTER TEMPLAT ANEKDOT (48 BANK KEJADIAN PAUD)
-- ============================================================================
-- JALANKAN SEKALI DI SUPABASE -> SQL EDITOR -> NEW QUERY -> RUN
-- Mendukung:
--   1. Operator PAUD mengelola daftar kategori kejadian, uraian {nama_anak},
--      dan pasangan tindak lanjut di menu Kurikulum & Templat
--   2. Guru PAUD memilih kejadian cepat (Quick-Pick Chip) di form Catat Anekdot
--      sehingga Uraian, Tindak Lanjut, dan Aspek terisi otomatis & tetap editable
--   3. Idempoten: aman dijalankan ulang tanpa membuat data duplikat
-- ============================================================================

DO $$ BEGIN
  CREATE TYPE public.sifat_kejadian_enum AS ENUM ('positif', 'pendampingan');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.templat_anekdot (
  id_templat_anekdot     SERIAL PRIMARY KEY,
  id_aspek               INT NOT NULL REFERENCES public.aspek_perkembangan(id_aspek) ON DELETE RESTRICT,
  label_singkat          VARCHAR(80) NOT NULL,
  sifat_kejadian         public.sifat_kejadian_enum NOT NULL DEFAULT 'positif',
  templat_uraian         TEXT NOT NULL,
  templat_tindak_lanjut  TEXT NOT NULL,
  status_aktif           BOOLEAN NOT NULL DEFAULT TRUE,
  urutan                 INT NOT NULL DEFAULT 0,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_aspek, label_singkat)
);

CREATE INDEX IF NOT EXISTS idx_templat_anekdot_aspek ON public.templat_anekdot(id_aspek);
CREATE INDEX IF NOT EXISTS idx_templat_anekdot_aktif ON public.templat_anekdot(status_aktif, urutan);

-- Tambahkan kolom opsional pada catatan_anekdot agar tag aspek & referensi templat tersimpan persisten
ALTER TABLE public.catatan_anekdot
  ADD COLUMN IF NOT EXISTS id_templat_anekdot INT REFERENCES public.templat_anekdot(id_templat_anekdot) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS aspek_tags TEXT[] DEFAULT '{}';

-- Izin akses & RLS untuk pengguna terautentikasi
GRANT ALL PRIVILEGES ON TABLE public.templat_anekdot TO authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.templat_anekdot_id_templat_anekdot_seq TO authenticated, service_role;

ALTER TABLE public.templat_anekdot ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "templat_anekdot_authenticated_all" ON public.templat_anekdot;
CREATE POLICY "templat_anekdot_authenticated_all" ON public.templat_anekdot
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ============================================================================
-- SEED 48 BANK TEMPLAT ANEKDOT PAUD OBJEKTIF SIAP PAKAI (8 PER ASPEK)
-- ============================================================================
INSERT INTO public.templat_anekdot
  (id_aspek, label_singkat, sifat_kejadian, templat_uraian, templat_tindak_lanjut, urutan)
SELECT a.id_aspek, v.label_singkat, v.sifat_kejadian::public.sifat_kejadian_enum,
       v.templat_uraian, v.templat_tindak_lanjut, v.urutan
FROM (
  VALUES
    -- A. Nilai Agama & Budi Pekerti (1-8)
    ('%Agama%', 'Berdoa sebelum kegiatan', 'positif',
     '{nama_anak} duduk tenang, menengadahkan tangan, dan mengikuti doa sebelum belajar serta makan hingga selesai.',
     'Berikan pujian positif dan beri kesempatan memimpin doa secara bergiliran di kegiatan berikutnya.', 1),
    ('%Agama%', 'Mengucap salam & kata santun', 'positif',
     '{nama_anak} mengucap salam saat datang serta menggunakan kata tolong, maaf, dan terima kasih saat berinteraksi dengan guru dan teman.',
     'Apresiasi kebiasaan santun anak dan terus teladankan pembiasaan kata santun setiap hari.', 2),
    ('%Agama%', 'Merapikan alat main sendiri', 'positif',
     '{nama_anak} mengembalikan balok dan alat belajar ke rak semula setelah selesai bermain tanpa diminta guru.',
     'Beri penguatan verbal atas rasa tanggung jawab anak agar konsisten diterapkan di sekolah dan rumah.', 3),
    ('%Agama%', 'Membuang sampah di tempatnya', 'positif',
     '{nama_anak} membuang bungkus makanan dan potongan kertas sisa kegiatan ke tempat sampah secara mandiri.',
     'Puji kepedulian anak terhadap kebersihan lingkungan dan libatkan sebagai contoh bagi teman sekelas.', 4),
    ('%Agama%', 'Menyayangi tanaman & hewan', 'positif',
     '{nama_anak} menyiram tanaman di halaman dengan hati-hati dan tidak merusak daun maupun serangga kecil yang dilihatnya.',
     'Ajak anak mengamati pertumbuhan tanaman secara rutin untuk menumbuhkan rasa syukur dan peduli alam.', 5),
    ('%Agama%', 'Perlu diingatkan saat berdoa', 'pendampingan',
     '{nama_anak} masih menoleh ke sekitar dan berbicara dengan teman saat doa bersama berlangsung sehingga perlu diingatkan guru.',
     'Dampingi anak secara lembut di dekat guru saat berdoa dan beri contoh sikap berdoa yang tenang.', 6),
    ('%Agama%', 'Belum merapikan mainan sendiri', 'pendampingan',
     '{nama_anak} langsung berpindah ke kegiatan lain setelah bermain dan baru mau merapikan mainan setelah dibantu guru.',
     'Ajak merapikan bersama sambil bernyanyi singkat agar anak terbiasa menyelesaikan tanggung jawabnya.', 7),
    ('%Agama%', 'Perlu diingatkan jaga kebersihan', 'pendampingan',
     '{nama_anak} masih meletakkan sisa bungkus makanan di meja dan perlu diingatkan guru untuk membuangnya ke tempat sampah.',
     'Berikan pengingat visual dan ajak anak langsung membuang sampah bersama-sama setelah waktu makan.', 8),

    -- B. Fisik-Motorik (9-16)
    ('%Motorik%', 'Menggunting & menempel rapi', 'positif',
     '{nama_anak} memegang gunting dengan posisi jari yang tepat dan menggunting mengikuti garis pola sederhana secara mandiri.',
     'Sediakan pola guntingan dengan bentuk lengkung atau variasi baru untuk mengasah motorik halusnya.', 9),
    ('%Motorik%', 'Aktif & seimbang saat gerak', 'positif',
     '{nama_anak} berjalan di garis lurus, melompat dengan dua kaki, dan menjaga keseimbangan tubuh tanpa terjatuh saat kegiatan di halaman.',
     'Ajak anak mengikuti permainan gerak dan lagu atau lintasan rintangan sederhana untuk melatih koordinasi.', 10),
    ('%Motorik%', 'Mandiri makan & cuci tangan', 'positif',
     '{nama_anak} membuka kotak bekal sendiri, makan dengan rapi, serta mencuci tangan memakai sabun sebelum dan sesudah makan.',
     'Berikan apresiasi atas kemandirian anak dan sampaikan perkembangan baik ini kepada orang tua.', 11),
    ('%Motorik%', 'Menangkap & melempar bola', 'positif',
     '{nama_anak} mampu melempar bola ke arah teman dan menangkap bola berukuran sedang dengan kedua tangan secara tepat.',
     'Variasikan jarak lempar-tangkap atau gunakan target keranjang untuk meningkatkan koordinasi mata dan tangan.', 12),
    ('%Motorik%', 'Memakai sepatu & tas sendiri', 'positif',
     '{nama_anak} memasang sepatu dengan posisi kanan-kiri yang benar dan memakai tasnya sendiri saat bersiap pulang.',
     'Puji kemandirian anak dalam merawat diri dan beri waktu yang cukup agar kebiasaan ini terus terjaga.', 13),
    ('%Motorik%', 'Butuh bantuan pegang pensil', 'pendampingan',
     '{nama_anak} masih menggenggam krayon atau pensil dengan seluruh telapak tangan sehingga goresannya belum mantap.',
     'Latih kekuatan jari melalui permainan meremas plastisin, meronce manik besar, atau menjepit benda kecil.', 14),
    ('%Motorik%', 'Masih ragu gerak keseimbangan', 'pendampingan',
     '{nama_anak} tampak ragu dan memegang tangan guru saat diminta berjalan di garis lurus atau melompat melewati rintangan rendah.',
     'Latih keseimbangan secara bertahap dimulai dari jarak pendek sambil memberi dukungan semangat.', 15),
    ('%Motorik%', 'Butuh bantuan saat makan/toilet', 'pendampingan',
     '{nama_anak} masih meminta bantuan guru untuk membuka wadah makan atau merapikan pakaian setelah dari toilet.',
     'Latih langkah demi langkah secara sabar dan komunikasikan dengan orang tua agar dibiasakan juga di rumah.', 16),

    -- C. Kognitif (17-24)
    ('%Kognitif%', 'Mengelompokkan warna & bentuk', 'positif',
     '{nama_anak} menyebutkan dan mengelompokkan balok berdasarkan warna dasar serta bentuk geometri dengan tepat.',
     'Beri tantangan lanjutan berupa pengelompokan berdasarkan ukuran (besar-kecil) atau pola berulang.', 17),
    ('%Kognitif%', 'Membilang benda berurutan', 'positif',
     '{nama_anak} membilang benda konkret secara berurutan 1 sampai 10 sambil menunjuk setiap benda satu per satu dengan benar.',
     'Kembangkan konsep bilangan melalui permainan berhitung benda sehari-hari atau mencocokkan angka dengan jumlah benda.', 18),
    ('%Kognitif%', 'Menyelesaikan puzzle mandiri', 'positif',
     '{nama_anak} mencocokkan kepingan puzzle satu per satu dengan tekun hingga seluruh gambar tersusun utuh tanpa bantuan.',
     'Sediakan puzzle dengan jumlah kepingan lebih banyak dan puji kesabaran serta usaha anak.', 19),
    ('%Kognitif%', 'Mengenal ukuran besar-kecil', 'positif',
     '{nama_anak} mengurutkan benda dari yang paling kecil ke paling besar serta membedakan benda panjang dan pendek dengan tepat.',
     'Ajak anak membandingkan berat-ringan atau banyak-sedikit pada kegiatan eksplorasi sentra berikutnya.', 20),
    ('%Kognitif%', 'Aktif bertanya & ingin tahu', 'positif',
     '{nama_anak} mengamati benda percobaan dengan saksama dan mengajukan pertanyaan tentang bagaimana sesuatu dapat terjadi.',
     'Fasilitasi rasa ingin tahu anak dengan mengajak mencoba langsung dan menjawab pertanyaannya dengan bahasa sederhana.', 21),
    ('%Kognitif%', 'Mudah teralihkan saat tugas', 'pendampingan',
     '{nama_anak} beberapa kali berhenti mengerjakan kegiatan meja karena melihat teman lain sehingga tugasnya belum selesai.',
     'Berikan instruksi singkat satu langkah demi satu langkah dan tempatkan anak di area yang minim distraksi.', 22),
    ('%Kognitif%', 'Masih tertukar warna/bentuk', 'pendampingan',
     '{nama_anak} masih beberapa kali tertukar saat menyebutkan nama warna atau membedakan bentuk segitiga dan persegi.',
     'Kenalkan warna dan bentuk melalui benda konkret di sekitar kelas secara berulang dalam suasana bermain.', 23),
    ('%Kognitif%', 'Butuh bimbingan saat membilang', 'pendampingan',
     '{nama_anak} masih melompati urutan angka saat membilang benda lebih dari 5 sehingga perlu dituntun guru.',
     'Latih membilang perlahan 1 sampai 5 terlebih dahulu sambil menggeser benda satu per satu secara langsung.', 24),

    -- D. Bahasa (25-32)
    ('%Bahasa%', 'Berani bercerita di depan kelas', 'positif',
     '{nama_anak} berdiri di depan teman-teman dan menceritakan pengalaman atau hasil karyanya dengan suara terdengar jelas.',
     'Beri ruang rutin untuk bercerita dan ajukan pertanyaan terbuka agar kosakata anak semakin kaya.', 25),
    ('%Bahasa%', 'Paham instruksi 2-3 tahap', 'positif',
     '{nama_anak} menyimak penjelasan guru lalu menjalankan instruksi 2 sampai 3 langkah secara berurutan tanpa perlu diulang.',
     'Pertahankan kebiasaan komunikasi dua arah dan libatkan anak dalam permainan pesan berantai sederhana.', 26),
    ('%Bahasa%', 'Mengenal huruf & nama sendiri', 'positif',
     '{nama_anak} mengenali kartu nama miliknya sendiri dan menyebutkan beberapa huruf awal pada namanya dengan benar.',
     'Sediakan kartu huruf atau permainan menyusun nama untuk memperkuat keaksaraan awal secara menyenangkan.', 27),
    ('%Bahasa%', 'Menjawab pertanyaan cerita', 'positif',
     '{nama_anak} menyimak buku cerita bergambar dan menjawab pertanyaan sederhana mengenai tokoh serta isi cerita dengan tepat.',
     'Ajak anak menebak kelanjutan cerita atau menceritakan ulang dengan bahasanya sendiri di sesi membaca berikutnya.', 28),
    ('%Bahasa%', 'Mengungkapkan keinginan jelas', 'positif',
     '{nama_anak} menyampaikan kebutuhannya kepada guru dan teman menggunakan kalimat sederhana yang mudah dipahami.',
     'Berikan respons positif setiap kali anak berkomunikasi dengan jelas agar kepercayaan dirinya terus tumbuh.', 29),
    ('%Bahasa%', 'Masih malu bicara di kelompok', 'pendampingan',
     '{nama_anak} hanya tersenyum atau mengangguk ketika ditanya di depan kelompok besar, namun mau menjawab pelan saat didekati guru.',
     'Ajak berbicara santai secara personal atau dalam kelompok kecil terlebih dahulu agar anak merasa aman dan nyaman.', 30),
    ('%Bahasa%', 'Pengucapan kata belum jelas', 'pendampingan',
     '{nama_anak} antusias berbicara, namun beberapa bunyi kata masih belum terdengar jelas sehingga guru perlu mengonfirmasi maksudnya.',
     'Ulangi kata yang dimaksud dengan pelafalan yang jelas dan ramah tanpa menyalahkan, serta ajak bernyanyi bersama.', 31),
    ('%Bahasa%', 'Perlu pengulangan instruksi', 'pendampingan',
     '{nama_anak} tampak diam setelah instruksi diberikan dan baru mulai mengikuti kegiatan setelah guru mengulang arahan secara personal.',
     'Panggil nama anak untuk memastikan kontak mata terlebih dahulu, lalu sampaikan instruksi singkat satu per satu.', 32),

    -- E. Sosial Emosional (33-40)
    ('%Sosial%', 'Mau berbagi & bergantian', 'positif',
     '{nama_anak} meminjamkan mainannya kepada teman dan bergantian menggunakan alat bermain bersama dengan tenang.',
     'Berikan pujian spesifik atas sikap berbagi anak agar menjadi teladan positif bagi teman sekelas.', 33),
    ('%Sosial%', 'Menolong teman yang kesulitan', 'positif',
     '{nama_anak} membantu mengambilkan barang teman yang jatuh dan menawarkan bantuan saat melihat teman kesulitan.',
     'Apresiasi perilaku peduli anak dan ceritakan momen baik ini kepada orang tua sebagai penguatan positif.', 34),
    ('%Sosial%', 'Sabar menunggu giliran antre', 'positif',
     '{nama_anak} berdiri di barisan dengan tertib dan menunggu giliran mencuci tangan maupun mengambil alat tanpa mendorong teman.',
     'Berikan pujian atas kesabaran anak dan pertahankan pembiasaan antre pada setiap pergantian kegiatan.', 35),
    ('%Sosial%', 'Bekerja sama dalam kelompok', 'positif',
     '{nama_anak} mau berbagi peran dengan teman saat menyusun balok bersama dan mendengarkan ide teman dalam kelompoknya.',
     'Berikan lebih banyak kegiatan proyek kelompok kecil untuk mengasah keterampilan kerja sama anak.', 36),
    ('%Sosial%', 'Cepat tenang saat kecewa', 'positif',
     '{nama_anak} sempat terlihat murung ketika hasil susunan baloknya jatuh, namun segera tenang dan mau mencoba menyusun ulang.',
     'Puji ketangguhan anak dalam mengelola emosi dan mencoba kembali tanpa menyerah.', 37),
    ('%Sosial%', 'Menangis saat berpisah/konflik', 'pendampingan',
     '{nama_anak} menangis saat berpisah dengan orang tua atau ketika berebut mainan, lalu berangsur tenang setelah ditemani guru.',
     'Validasi perasaan anak dengan tenang, latih menyampaikan keinginan dengan kata-kata, dan komunikasikan ke orang tua.', 38),
    ('%Sosial%', 'Belum sabar menunggu giliran', 'pendampingan',
     '{nama_anak} langsung mengambil alat main atau maju ke depan barisan saat teman lain sedang mendapat giliran.',
     'Ingatkan aturan bergantian dengan bahasa lembut dan beri tanda giliran yang jelas agar anak memahami batasnya.', 39),
    ('%Sosial%', 'Masih enggan bergabung bermain', 'pendampingan',
     '{nama_anak} memilih duduk sendiri mengamati dari pinggir dan belum mau bergabung saat diajak teman bermain bersama.',
     'Dampingi anak masuk ke permainan kelompok kecil (1-2 teman) secara bertahap tanpa memaksa.', 40),

    -- F. Seni (41-48)
    ('%Seni%', 'Kreatif padukan warna & bentuk', 'positif',
     '{nama_anak} memadukan beberapa warna krayon dan cat serta membuat bentuk gambar sesuai imajinasinya sendiri.',
     'Pajang hasil karya anak di kelas/portofolio dan tanyakan makna gambarnya untuk menghargai ide anak.', 41),
    ('%Seni%', 'Antusias bernyanyi & menari', 'positif',
     '{nama_anak} bernyanyi mengikuti irama lagu dengan ceria dan menirukan gerakan tari sederhana dengan ekspresif.',
     'Libatkan anak dalam kegiatan musik sederhana atau tampil bersama kelompok kecil untuk menyalurkan minatnya.', 42),
    ('%Seni%', 'Tekun membentuk plastisin/kolase', 'positif',
     '{nama_anak} fokus membentuk berbagai benda dari plastisin dan menempel bahan kolase hingga menghasilkan karya yang utuh.',
     'Sediakan beragam media bahan alam (daun kering, biji-bijian, kertas warna) untuk memperkaya eksplorasi karyanya.', 43),
    ('%Seni%', 'Ekspresif saat bermain peran', 'positif',
     '{nama_anak} memerankan tokoh dengan dialog spontan dan mimik yang ekspresif saat bermain peran bersama teman.',
     'Sediakan properti bermain peran sederhana untuk mendukung imajinasi dan kemampuan ekspresi anak.', 44),
    ('%Seni%', 'Bangga menunjukkan hasil karya', 'positif',
     '{nama_anak} tersenyum senang saat menyelesaikan karyanya dan menunjukkannya kepada guru sambil menjelaskan bagian-bagiannya.',
     'Berikan apresiasi spesifik terhadap detail karya anak dan dokumentasikan ke portofolio untuk dibagikan ke orang tua.', 45),
    ('%Seni%', 'Masih ragu memulai menggambar', 'pendampingan',
     '{nama_anak} lama memandangi kertas kosong dan mengatakan tidak bisa sebelum akhirnya mau mencoret setelah diberi contoh ringan.',
     'Yakinkan anak bahwa tidak ada gambar yang salah dan mulai dengan aktivitas bebas seperti cap jari atau melukis bebas.', 46),
    ('%Seni%', 'Belum ikut gerak & lagu bersama', 'pendampingan',
     '{nama_anak} hanya duduk mengamati teman-teman saat sesi bernyanyi dan gerak lagu berlangsung.',
     'Ajak anak bertepuk tangan mengikuti irama dari tempat duduknya terlebih dahulu agar perlahan merasa nyaman ikut bergerak.', 47),
    ('%Seni%', 'Cepat bosan menyelesaikan karya', 'pendampingan',
     '{nama_anak} baru mewarnai sebagian kecil gambar lalu ingin segera berhenti dan berpindah ke area bermain lain.',
     'Berikan media karya berukuran lebih kecil atau bahan seni yang bervariasi agar anak tetap tertarik hingga selesai.', 48)
) AS v(aspek_pattern, label_singkat, sifat_kejadian, templat_uraian, templat_tindak_lanjut, urutan)
JOIN LATERAL (
  SELECT id_aspek FROM public.aspek_perkembangan
  WHERE nama_aspek ILIKE v.aspek_pattern
  ORDER BY id_aspek ASC
  LIMIT 1
) a ON TRUE
ON CONFLICT (id_aspek, label_singkat) DO NOTHING;
