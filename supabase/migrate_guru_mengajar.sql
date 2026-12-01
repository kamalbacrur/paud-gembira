-- ============================================================================
-- PAUD Gembira RW 06 — MIGRASI RELASI MULTI-GURU MENGAJAR PER KELAS (M:N)
-- ============================================================================
-- JALANKAN SEKALI DI SUPABASE -> SQL EDITOR -> NEW QUERY -> RUN
-- Mendukung:
--   1. Satu kelas dapat diajar oleh lebih dari 1 guru (Team Teaching PAUD)
--   2. Satu guru juga fleksibel mengajar pada 1 atau lebih kelas
--   3. Otomatis menyalin data guru kelas yang sudah ada sebelumnya dari tabel `kelas`
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.guru_kelas (
  id_guru_kelas SERIAL PRIMARY KEY,
  id_kelas      INT NOT NULL REFERENCES public.kelas(id_kelas) ON DELETE CASCADE,
  id_guru       INT NOT NULL REFERENCES public.guru(id_guru) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_kelas, id_guru)
);

CREATE INDEX IF NOT EXISTS idx_guru_kelas_id_kelas ON public.guru_kelas(id_kelas);
CREATE INDEX IF NOT EXISTS idx_guru_kelas_id_guru  ON public.guru_kelas(id_guru);

-- Salin penugasan guru yang sudah ada pada kolom `kelas.id_guru` agar data lama tidak hilang
INSERT INTO public.guru_kelas (id_kelas, id_guru)
SELECT id_kelas, id_guru
FROM public.kelas
WHERE id_guru IS NOT NULL
ON CONFLICT (id_kelas, id_guru) DO NOTHING;

-- Berikan izin akses & RLS untuk pengguna terautentikasi
GRANT ALL PRIVILEGES ON TABLE public.guru_kelas TO authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.guru_kelas_id_guru_kelas_seq TO authenticated, service_role;

ALTER TABLE public.guru_kelas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guru_kelas_authenticated_all" ON public.guru_kelas;
CREATE POLICY "guru_kelas_authenticated_all" ON public.guru_kelas
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
