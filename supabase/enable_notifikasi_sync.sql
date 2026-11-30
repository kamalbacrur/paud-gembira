-- ============================================================================
-- PAUD Gembira RW 06 — SINKRONISASI STATUS BACA NOTIFIKASI LINTAS PERAN
-- ============================================================================
-- JALANKAN SEKALI DI SUPABASE -> SQL EDITOR -> NEW QUERY -> RUN
-- Menyimpan status "Sudah Dibaca" (read state) per akun pengguna (Guru, Kepala PAUD,
-- dan Operator) agar konsisten saat halaman di-refresh maupun pindah perangkat.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notifikasi_dibaca (
  id_baca      SERIAL PRIMARY KEY,
  id_pengguna  INT NOT NULL REFERENCES public.pengguna(id_pengguna) ON DELETE CASCADE,
  notif_key    VARCHAR(180) NOT NULL,
  dibaca_pada  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_pengguna, notif_key)
);

CREATE INDEX IF NOT EXISTS idx_notifikasi_dibaca_pengguna
  ON public.notifikasi_dibaca(id_pengguna);

GRANT ALL PRIVILEGES ON TABLE public.notifikasi_dibaca TO authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.notifikasi_dibaca_id_baca_seq TO authenticated, service_role;

ALTER TABLE public.notifikasi_dibaca ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifikasi_dibaca_authenticated_all" ON public.notifikasi_dibaca;
CREATE POLICY "notifikasi_dibaca_authenticated_all" ON public.notifikasi_dibaca
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
