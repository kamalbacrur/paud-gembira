import type { TemplatAnekdotItem } from "@/lib/data/cmsStore";

const TEMPLAT_ANEKDOT_STORAGE_KEY = "pg_templat_anekdot_cache_v1";

/**
 * 48 Bank Templat Anekdot PAUD Objektif Siap Pakai (8 per Aspek x 6 Aspek).
 * Digunakan sebagai fallback instan di PWA Guru saat offline atau sebelum
 * migrasi `supabase/migrate_templat_anekdot.sql` dijalankan.
 */
export const DEFAULT_TEMPLAT_ANEKDOT: TemplatAnekdotItem[] = [
  // A. Nilai Agama & Budi Pekerti (1-8)
  {
    id: 1,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Berdoa sebelum kegiatan",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} duduk tenang, menengadahkan tangan, dan mengikuti doa sebelum belajar serta makan hingga selesai.",
    templatTindakLanjut:
      "Berikan pujian positif dan beri kesempatan memimpin doa secara bergiliran di kegiatan berikutnya.",
    statusAktif: true,
    urutan: 1,
  },
  {
    id: 2,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Mengucap salam & kata santun",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mengucap salam saat datang serta menggunakan kata tolong, maaf, dan terima kasih saat berinteraksi dengan guru dan teman.",
    templatTindakLanjut:
      "Apresiasi kebiasaan santun anak dan terus teladankan pembiasaan kata santun setiap hari.",
    statusAktif: true,
    urutan: 2,
  },
  {
    id: 3,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Merapikan alat main sendiri",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mengembalikan balok dan alat belajar ke rak semula setelah selesai bermain tanpa diminta guru.",
    templatTindakLanjut:
      "Beri penguatan verbal atas rasa tanggung jawab anak agar konsisten diterapkan di sekolah dan rumah.",
    statusAktif: true,
    urutan: 3,
  },
  {
    id: 4,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Membuang sampah di tempatnya",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} membuang bungkus makanan dan potongan kertas sisa kegiatan ke tempat sampah secara mandiri.",
    templatTindakLanjut:
      "Puji kepedulian anak terhadap kebersihan lingkungan dan libatkan sebagai contoh bagi teman sekelas.",
    statusAktif: true,
    urutan: 4,
  },
  {
    id: 5,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Menyayangi tanaman & hewan",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} menyiram tanaman di halaman dengan hati-hati dan tidak merusak daun maupun serangga kecil yang dilihatnya.",
    templatTindakLanjut:
      "Ajak anak mengamati pertumbuhan tanaman secara rutin untuk menumbuhkan rasa syukur dan peduli alam.",
    statusAktif: true,
    urutan: 5,
  },
  {
    id: 6,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Perlu diingatkan saat berdoa",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} masih menoleh ke sekitar dan berbicara dengan teman saat doa bersama berlangsung sehingga perlu diingatkan guru.",
    templatTindakLanjut:
      "Dampingi anak secara lembut di dekat guru saat berdoa dan beri contoh sikap berdoa yang tenang.",
    statusAktif: true,
    urutan: 6,
  },
  {
    id: 7,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Belum merapikan mainan sendiri",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} langsung berpindah ke kegiatan lain setelah bermain dan baru mau merapikan mainan setelah dibantu guru.",
    templatTindakLanjut:
      "Ajak merapikan bersama sambil bernyanyi singkat agar anak terbiasa menyelesaikan tanggung jawabnya.",
    statusAktif: true,
    urutan: 7,
  },
  {
    id: 8,
    idAspek: 1,
    aspek: "Nilai Agama & Budi Pekerti",
    labelSingkat: "Perlu diingatkan jaga kebersihan",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} masih meletakkan sisa bungkus makanan di meja dan perlu diingatkan guru untuk membuangnya ke tempat sampah.",
    templatTindakLanjut:
      "Berikan pengingat visual dan ajak anak langsung membuang sampah bersama-sama setelah waktu makan.",
    statusAktif: true,
    urutan: 8,
  },

  // B. Fisik-Motorik (9-16)
  {
    id: 9,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Menggunting & menempel rapi",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} memegang gunting dengan posisi jari yang tepat dan menggunting mengikuti garis pola sederhana secara mandiri.",
    templatTindakLanjut:
      "Sediakan pola guntingan dengan bentuk lengkung atau variasi baru untuk mengasah motorik halusnya.",
    statusAktif: true,
    urutan: 9,
  },
  {
    id: 10,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Aktif & seimbang saat gerak",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} berjalan di garis lurus, melompat dengan dua kaki, dan menjaga keseimbangan tubuh tanpa terjatuh saat kegiatan di halaman.",
    templatTindakLanjut:
      "Ajak anak mengikuti permainan gerak dan lagu atau lintasan rintangan sederhana untuk melatih koordinasi.",
    statusAktif: true,
    urutan: 10,
  },
  {
    id: 11,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Mandiri makan & cuci tangan",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} membuka kotak bekal sendiri, makan dengan rapi, serta mencuci tangan memakai sabun sebelum dan sesudah makan.",
    templatTindakLanjut:
      "Berikan apresiasi atas kemandirian anak dan sampaikan perkembangan baik ini kepada orang tua.",
    statusAktif: true,
    urutan: 11,
  },
  {
    id: 12,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Menangkap & melempar bola",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mampu melempar bola ke arah teman dan menangkap bola berukuran sedang dengan kedua tangan secara tepat.",
    templatTindakLanjut:
      "Variasikan jarak lempar-tangkap atau gunakan target keranjang untuk meningkatkan koordinasi mata dan tangan.",
    statusAktif: true,
    urutan: 12,
  },
  {
    id: 13,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Memakai sepatu & tas sendiri",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} memasang sepatu dengan posisi kanan-kiri yang benar dan memakai tasnya sendiri saat bersiap pulang.",
    templatTindakLanjut:
      "Puji kemandirian anak dalam merawat diri dan beri waktu yang cukup agar kebiasaan ini terus terjaga.",
    statusAktif: true,
    urutan: 13,
  },
  {
    id: 14,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Butuh bantuan pegang pensil",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} masih menggenggam krayon atau pensil dengan seluruh telapak tangan sehingga goresannya belum mantap.",
    templatTindakLanjut:
      "Latih kekuatan jari melalui permainan meremas plastisin, meronce manik besar, atau menjepit benda kecil.",
    statusAktif: true,
    urutan: 14,
  },
  {
    id: 15,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Masih ragu gerak keseimbangan",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} tampak ragu dan memegang tangan guru saat diminta berjalan di garis lurus atau melompat melewati rintangan rendah.",
    templatTindakLanjut:
      "Latih keseimbangan secara bertahap dimulai dari jarak pendek sambil memberi dukungan semangat.",
    statusAktif: true,
    urutan: 15,
  },
  {
    id: 16,
    idAspek: 2,
    aspek: "Fisik-Motorik",
    labelSingkat: "Butuh bantuan saat makan/toilet",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} masih meminta bantuan guru untuk membuka wadah makan atau merapikan pakaian setelah dari toilet.",
    templatTindakLanjut:
      "Latih langkah demi langkah secara sabar dan komunikasikan dengan orang tua agar dibiasakan juga di rumah.",
    statusAktif: true,
    urutan: 16,
  },

  // C. Kognitif (17-24)
  {
    id: 17,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Mengelompokkan warna & bentuk",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} menyebutkan dan mengelompokkan balok berdasarkan warna dasar serta bentuk geometri dengan tepat.",
    templatTindakLanjut:
      "Beri tantangan lanjutan berupa pengelompokan berdasarkan ukuran (besar-kecil) atau pola berulang.",
    statusAktif: true,
    urutan: 17,
  },
  {
    id: 18,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Membilang benda berurutan",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} membilang benda konkret secara berurutan 1 sampai 10 sambil menunjuk setiap benda satu per satu dengan benar.",
    templatTindakLanjut:
      "Kembangkan konsep bilangan melalui permainan berhitung benda sehari-hari atau mencocokkan angka dengan jumlah benda.",
    statusAktif: true,
    urutan: 18,
  },
  {
    id: 19,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Menyelesaikan puzzle mandiri",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mencocokkan kepingan puzzle satu per satu dengan tekun hingga seluruh gambar tersusun utuh tanpa bantuan.",
    templatTindakLanjut:
      "Sediakan puzzle dengan jumlah kepingan lebih banyak dan puji kesabaran serta usaha anak.",
    statusAktif: true,
    urutan: 19,
  },
  {
    id: 20,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Mengenal ukuran besar-kecil",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mengurutkan benda dari yang paling kecil ke paling besar serta membedakan benda panjang dan pendek dengan tepat.",
    templatTindakLanjut:
      "Ajak anak membandingkan berat-ringan atau banyak-sedikit pada kegiatan eksplorasi sentra berikutnya.",
    statusAktif: true,
    urutan: 20,
  },
  {
    id: 21,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Aktif bertanya & ingin tahu",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mengamati benda percobaan dengan saksama dan mengajukan pertanyaan tentang bagaimana sesuatu dapat terjadi.",
    templatTindakLanjut:
      "Fasilitasi rasa ingin tahu anak dengan mengajak mencoba langsung dan menjawab pertanyaannya dengan bahasa sederhana.",
    statusAktif: true,
    urutan: 21,
  },
  {
    id: 22,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Mudah teralihkan saat tugas",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} beberapa kali berhenti mengerjakan kegiatan meja karena melihat teman lain sehingga tugasnya belum selesai.",
    templatTindakLanjut:
      "Berikan instruksi singkat satu langkah demi satu langkah dan tempatkan anak di area yang minim distraksi.",
    statusAktif: true,
    urutan: 22,
  },
  {
    id: 23,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Masih tertukar warna/bentuk",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} masih beberapa kali tertukar saat menyebutkan nama warna atau membedakan bentuk segitiga dan persegi.",
    templatTindakLanjut:
      "Kenalkan warna dan bentuk melalui benda konkret di sekitar kelas secara berulang dalam suasana bermain.",
    statusAktif: true,
    urutan: 23,
  },
  {
    id: 24,
    idAspek: 3,
    aspek: "Kognitif",
    labelSingkat: "Butuh bimbingan saat membilang",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} masih melompati urutan angka saat membilang benda lebih dari 5 sehingga perlu dituntun guru.",
    templatTindakLanjut:
      "Latih membilang perlahan 1 sampai 5 terlebih dahulu sambil menggeser benda satu per satu secara langsung.",
    statusAktif: true,
    urutan: 24,
  },

  // D. Bahasa (25-32)
  {
    id: 25,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Berani bercerita di depan kelas",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} berdiri di depan teman-teman dan menceritakan pengalaman atau hasil karyanya dengan suara terdengar jelas.",
    templatTindakLanjut:
      "Beri ruang rutin untuk bercerita dan ajukan pertanyaan terbuka agar kosakata anak semakin kaya.",
    statusAktif: true,
    urutan: 25,
  },
  {
    id: 26,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Paham instruksi 2-3 tahap",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} menyimak penjelasan guru lalu menjalankan instruksi 2 sampai 3 langkah secara berurutan tanpa perlu diulang.",
    templatTindakLanjut:
      "Pertahankan kebiasaan komunikasi dua arah dan libatkan anak dalam permainan pesan berantai sederhana.",
    statusAktif: true,
    urutan: 26,
  },
  {
    id: 27,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Mengenal huruf & nama sendiri",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mengenali kartu nama miliknya sendiri dan menyebutkan beberapa huruf awal pada namanya dengan benar.",
    templatTindakLanjut:
      "Sediakan kartu huruf atau permainan menyusun nama untuk memperkuat keaksaraan awal secara menyenangkan.",
    statusAktif: true,
    urutan: 27,
  },
  {
    id: 28,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Menjawab pertanyaan cerita",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} menyimak buku cerita bergambar dan menjawab pertanyaan sederhana mengenai tokoh serta isi cerita dengan tepat.",
    templatTindakLanjut:
      "Ajak anak menebak kelanjutan cerita atau menceritakan ulang dengan bahasanya sendiri di sesi membaca berikutnya.",
    statusAktif: true,
    urutan: 28,
  },
  {
    id: 29,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Mengungkapkan keinginan jelas",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} menyampaikan kebutuhannya kepada guru dan teman menggunakan kalimat sederhana yang mudah dipahami.",
    templatTindakLanjut:
      "Berikan respons positif setiap kali anak berkomunikasi dengan jelas agar kepercayaan dirinya terus tumbuh.",
    statusAktif: true,
    urutan: 29,
  },
  {
    id: 30,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Masih malu bicara di kelompok",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} hanya tersenyum atau mengangguk ketika ditanya di depan kelompok besar, namun mau menjawab pelan saat didekati guru.",
    templatTindakLanjut:
      "Ajak berbicara santai secara personal atau dalam kelompok kecil terlebih dahulu agar anak merasa aman dan nyaman.",
    statusAktif: true,
    urutan: 30,
  },
  {
    id: 31,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Pengucapan kata belum jelas",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} antusias berbicara, namun beberapa bunyi kata masih belum terdengar jelas sehingga guru perlu mengonfirmasi maksudnya.",
    templatTindakLanjut:
      "Ulangi kata yang dimaksud dengan pelafalan yang jelas dan ramah tanpa menyalahkan, serta ajak bernyanyi bersama.",
    statusAktif: true,
    urutan: 31,
  },
  {
    id: 32,
    idAspek: 4,
    aspek: "Bahasa",
    labelSingkat: "Perlu pengulangan instruksi",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} tampak diam setelah instruksi diberikan dan baru mulai mengikuti kegiatan setelah guru mengulang arahan secara personal.",
    templatTindakLanjut:
      "Panggil nama anak untuk memastikan kontak mata terlebih dahulu, lalu sampaikan instruksi singkat satu per satu.",
    statusAktif: true,
    urutan: 32,
  },

  // E. Sosial Emosional (33-40)
  {
    id: 33,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Mau berbagi & bergantian",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} meminjamkan mainannya kepada teman dan bergantian menggunakan alat bermain bersama dengan tenang.",
    templatTindakLanjut:
      "Berikan pujian spesifik atas sikap berbagi anak agar menjadi teladan positif bagi teman sekelas.",
    statusAktif: true,
    urutan: 33,
  },
  {
    id: 34,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Menolong teman yang kesulitan",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} membantu mengambilkan barang teman yang jatuh dan menawarkan bantuan saat melihat teman kesulitan.",
    templatTindakLanjut:
      "Apresiasi perilaku peduli anak dan ceritakan momen baik ini kepada orang tua sebagai penguatan positif.",
    statusAktif: true,
    urutan: 34,
  },
  {
    id: 35,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Sabar menunggu giliran antre",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} berdiri di barisan dengan tertib dan menunggu giliran mencuci tangan maupun mengambil alat tanpa mendorong teman.",
    templatTindakLanjut:
      "Berikan pujian atas kesabaran anak dan pertahankan pembiasaan antre pada setiap pergantian kegiatan.",
    statusAktif: true,
    urutan: 35,
  },
  {
    id: 36,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Bekerja sama dalam kelompok",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} mau berbagi peran dengan teman saat menyusun balok bersama dan mendengarkan ide teman dalam kelompoknya.",
    templatTindakLanjut:
      "Berikan lebih banyak kegiatan proyek kelompok kecil untuk mengasah keterampilan kerja sama anak.",
    statusAktif: true,
    urutan: 36,
  },
  {
    id: 37,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Cepat tenang saat kecewa",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} sempat terlihat murung ketika hasil susunan baloknya jatuh, namun segera tenang dan mau mencoba menyusun ulang.",
    templatTindakLanjut:
      "Puji ketangguhan anak dalam mengelola emosi dan mencoba kembali tanpa menyerah.",
    statusAktif: true,
    urutan: 37,
  },
  {
    id: 38,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Menangis saat berpisah/konflik",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} menangis saat berpisah dengan orang tua atau ketika berebut mainan, lalu berangsur tenang setelah ditemani guru.",
    templatTindakLanjut:
      "Validasi perasaan anak dengan tenang, latih menyampaikan keinginan dengan kata-kata, dan komunikasikan ke orang tua.",
    statusAktif: true,
    urutan: 38,
  },
  {
    id: 39,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Belum sabar menunggu giliran",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} langsung mengambil alat main atau maju ke depan barisan saat teman lain sedang mendapat giliran.",
    templatTindakLanjut:
      "Ingatkan aturan bergantian dengan bahasa lembut dan beri tanda giliran yang jelas agar anak memahami batasnya.",
    statusAktif: true,
    urutan: 39,
  },
  {
    id: 40,
    idAspek: 5,
    aspek: "Sosial Emosional",
    labelSingkat: "Masih enggan bergabung bermain",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} memilih duduk sendiri mengamati dari pinggir dan belum mau bergabung saat diajak teman bermain bersama.",
    templatTindakLanjut:
      "Dampingi anak masuk ke permainan kelompok kecil (1-2 teman) secara bertahap tanpa memaksa.",
    statusAktif: true,
    urutan: 40,
  },

  // F. Seni (41-48)
  {
    id: 41,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Kreatif padukan warna & bentuk",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} memadukan beberapa warna krayon dan cat serta membuat bentuk gambar sesuai imajinasinya sendiri.",
    templatTindakLanjut:
      "Pajang hasil karya anak di kelas/portofolio dan tanyakan makna gambarnya untuk menghargai ide anak.",
    statusAktif: true,
    urutan: 41,
  },
  {
    id: 42,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Antusias bernyanyi & menari",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} bernyanyi mengikuti irama lagu dengan ceria dan menirukan gerakan tari sederhana dengan ekspresif.",
    templatTindakLanjut:
      "Libatkan anak dalam kegiatan musik sederhana atau tampil bersama kelompok kecil untuk menyalurkan minatnya.",
    statusAktif: true,
    urutan: 42,
  },
  {
    id: 43,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Tekun membentuk plastisin/kolase",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} fokus membentuk berbagai benda dari plastisin dan menempel bahan kolase hingga menghasilkan karya yang utuh.",
    templatTindakLanjut:
      "Sediakan beragam media bahan alam (daun kering, biji-bijian, kertas warna) untuk memperkaya eksplorasi karyanya.",
    statusAktif: true,
    urutan: 43,
  },
  {
    id: 44,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Ekspresif saat bermain peran",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} memerankan tokoh dengan dialog spontan dan mimik yang ekspresif saat bermain peran bersama teman.",
    templatTindakLanjut:
      "Sediakan properti bermain peran sederhana untuk mendukung imajinasi dan kemampuan ekspresi anak.",
    statusAktif: true,
    urutan: 44,
  },
  {
    id: 45,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Bangga menunjukkan hasil karya",
    sifatKejadian: "positif",
    templatUraian:
      "{nama_anak} tersenyum senang saat menyelesaikan karyanya dan menunjukkannya kepada guru sambil menjelaskan bagian-bagiannya.",
    templatTindakLanjut:
      "Berikan apresiasi spesifik terhadap detail karya anak dan dokumentasikan ke portofolio untuk dibagikan ke orang tua.",
    statusAktif: true,
    urutan: 45,
  },
  {
    id: 46,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Masih ragu memulai menggambar",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} lama memandangi kertas kosong dan mengatakan tidak bisa sebelum akhirnya mau mencoret setelah diberi contoh ringan.",
    templatTindakLanjut:
      "Yakinkan anak bahwa tidak ada gambar yang salah dan mulai dengan aktivitas bebas seperti cap jari atau melukis bebas.",
    statusAktif: true,
    urutan: 46,
  },
  {
    id: 47,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Belum ikut gerak & lagu bersama",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} hanya duduk mengamati teman-teman saat sesi bernyanyi dan gerak lagu berlangsung.",
    templatTindakLanjut:
      "Ajak anak bertepuk tangan mengikuti irama dari tempat duduknya terlebih dahulu agar perlahan merasa nyaman ikut bergerak.",
    statusAktif: true,
    urutan: 47,
  },
  {
    id: 48,
    idAspek: 6,
    aspek: "Seni",
    labelSingkat: "Cepat bosan menyelesaikan karya",
    sifatKejadian: "pendampingan",
    templatUraian:
      "{nama_anak} baru mewarnai sebagian kecil gambar lalu ingin segera berhenti dan berpindah ke area bermain lain.",
    templatTindakLanjut:
      "Berikan media karya berukuran lebih kecil atau bahan seni yang bervariasi agar anak tetap tertarik hingga selesai.",
    statusAktif: true,
    urutan: 48,
  },
];

export function loadTemplatAnekdotCache(): TemplatAnekdotItem[] {
  if (typeof window === "undefined") return DEFAULT_TEMPLAT_ANEKDOT;
  try {
    const raw = window.localStorage.getItem(TEMPLAT_ANEKDOT_STORAGE_KEY);
    if (!raw) return DEFAULT_TEMPLAT_ANEKDOT;
    const parsed = JSON.parse(raw) as TemplatAnekdotItem[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_TEMPLAT_ANEKDOT;
  } catch {
    return DEFAULT_TEMPLAT_ANEKDOT;
  }
}

export function saveTemplatAnekdotCache(items: TemplatAnekdotItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      TEMPLAT_ANEKDOT_STORAGE_KEY,
      JSON.stringify(items)
    );
  } catch {
    // ignore quota errors
  }
}

export function renderTemplatAnekdotText(
  template: string,
  namaAnak: string
): string {
  const cleanName = namaAnak.trim() || "Anak";
  return template.replace(/\{nama_anak\}/g, cleanName);
}

/**
 * Menentukan aspek perkembangan secara otomatis apabila guru mengetik uraian
 * kejadian secara manual tanpa memilih chip templat cepat.
 */
export function inferAspekFromUraian(uraianRaw: string): string {
  const text = uraianRaw.toLowerCase();
  if (
    /\b(doa|berdoa|salam|santun|maaf|terima kasih|tolong|sampah|kebersihan|tanaman|ibadah|syukur)\b/.test(
      text
    )
  ) {
    return "Nilai Agama & Budi Pekerti";
  }
  if (
    /\b(gunting|menggunting|lompat|melompar|melempar|menangkap|bola|seimbang|makan|cuci tangan|sepatu|pensil|krayon|toilet|lari)\b/.test(
      text
    )
  ) {
    return "Fisik-Motorik";
  }
  if (
    /\b(warna|bentuk|hitung|membilang|angka|puzzle|besar|kecil|panjang|pendek|pola|segitiga|persegi)\b/.test(
      text
    )
  ) {
    return "Kognitif";
  }
  if (
    /\b(cerita|bercerita|bicara|huruf|instruksi|kata|menjawab|bertanya|menyimak|buku)\b/.test(
      text
    )
  ) {
    return "Bahasa";
  }
  if (
    /\b(lukis|melukis|menggambar|gambar|mewarnai|nyanyi|bernyanyi|menari|lagu|plastisin|kolase|karya|peran)\b/.test(
      text
    )
  ) {
    return "Seni";
  }
  return "Sosial Emosional";
}
