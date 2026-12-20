-- ============================================================================
-- PAUD Gembira RW 06 — AUDIT LOG PERMANEN (APPEND-ONLY)
-- ============================================================================
-- Jalankan sekali di Supabase SQL Editor (aman dijalankan ulang / idempoten).
-- Mencatat aksi sensitif (hapus anak, ubah/nonaktifkan akun, persetujuan rapor,
-- perubahan periode aktif). Baris log hanya bisa ditambah (INSERT) dan dibaca
-- oleh Operator & Kepala PAUD — tidak bisa diubah/dihapus dari client.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_log (
  id_log         BIGSERIAL PRIMARY KEY,
  actor_auth_id  UUID DEFAULT auth.uid(),
  actor_email    TEXT,
  actor_peran    VARCHAR(30),
  aksi           VARCHAR(80) NOT NULL,
  entitas        VARCHAR(60) NOT NULL,
  entitas_id     TEXT,
  ringkasan      TEXT NOT NULL,
  metadata       JSONB NOT NULL DEFAULT '{}'::jsonb,
  dibuat_pada    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_dibuat_pada
  ON public.audit_log(dibuat_pada DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_aksi
  ON public.audit_log(aksi);

GRANT USAGE, SELECT ON SEQUENCE public.audit_log_id_log_seq TO authenticated, service_role;
GRANT INSERT, SELECT ON TABLE public.audit_log TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.audit_log TO service_role;

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_log_insert_authenticated" ON public.audit_log;
CREATE POLICY "audit_log_insert_authenticated" ON public.audit_log
  FOR INSERT TO authenticated
  WITH CHECK (actor_auth_id IS NULL OR actor_auth_id = auth.uid());

DROP POLICY IF EXISTS "audit_log_select_admin" ON public.audit_log;
CREATE POLICY "audit_log_select_admin" ON public.audit_log
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.pengguna p
      WHERE p.auth_user_id = auth.uid()
        AND p.status_aktif = TRUE
        AND p.peran IN ('operator', 'kepala_paud')
    )
  );
