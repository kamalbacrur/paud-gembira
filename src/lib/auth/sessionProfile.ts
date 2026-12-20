import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export type UserRole = "guru" | "kepala_paud" | "operator";

export interface ActiveUserProfile {
  nama: string;
  inisial: string;
  email: string;
  username: string;
  peran: UserRole;
  roleLabel: string;
  kelas: string;
  authMode: "supabase" | "demo";
}

const STORAGE_KEY = "pg_active_user_v1";
export const SESSION_EXPIRY_STORAGE_KEY = "pg_session_expires_at_v1";
export const ADMIN_SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 24 jam

/**
 * Hanya role Operator & Kepala PAUD yang terkena batas sesi 24 jam.
 * Role Guru dikecualikan agar PWA tetap nyaman dipakai tanpa logout otomatis.
 */
export function isRoleSubjectToSessionTimeout(
  role?: UserRole | null
): boolean {
  return role === "operator" || role === "kepala_paud";
}

const KNOWN_PROFILES: Record<string, Omit<ActiveUserProfile, "authMode">> = {
  "marsuli@gmail.com": {
    nama: "Bu Marsuli",
    inisial: "BM",
    email: "marsuli@gmail.com",
    username: "marsuli",
    peran: "guru",
    roleLabel: "Guru Mengajar · Kelas A",
    kelas: "Kelas A",
  },
  "fitri@gmail.com": {
    nama: "Bu Fitri",
    inisial: "BF",
    email: "fitri@gmail.com",
    username: "fitri",
    peran: "guru",
    roleLabel: "Guru Mengajar · Kelas B",
    kelas: "Kelas B",
  },
  "eka@gmail.com": {
    nama: "Bu Eka",
    inisial: "BE",
    email: "eka@gmail.com",
    username: "eka",
    peran: "guru",
    roleLabel: "Guru Mengajar · Kelas C",
    kelas: "Kelas C",
  },
  "ade@gmail.com": {
    nama: "Bu Ade",
    inisial: "BA",
    email: "ade@gmail.com",
    username: "ade",
    peran: "guru",
    roleLabel: "Guru Mengajar · Kelas A",
    kelas: "Kelas A",
  },
  "handarti@gmail.com": {
    nama: "Bu Handarti",
    inisial: "BH",
    email: "handarti@gmail.com",
    username: "handarti",
    peran: "guru",
    roleLabel: "Guru Mengajar · Kelas B",
    kelas: "Kelas B",
  },
  "adminpaud@gmail.com": {
    nama: "Operator PAUD",
    inisial: "OP",
    email: "adminpaud@gmail.com",
    username: "adminpaud",
    peran: "operator",
    roleLabel: "Operator PAUD",
    kelas: "Semua Kelas",
  },
  "kepsek06@gmail.com": {
    nama: "Kepala PAUD RW 06",
    inisial: "KP",
    email: "kepsek06@gmail.com",
    username: "kepsek06",
    peran: "kepala_paud",
    roleLabel: "Kepala PAUD",
    kelas: "Semua Kelas",
  },
  "rina.pratiwi@paudgembira.sch.id": {
    nama: "Rina Pratiwi",
    inisial: "RP",
    email: "rina.pratiwi@paudgembira.sch.id",
    username: "bu.rina",
    peran: "guru",
    roleLabel: "Guru Mengajar · Kelas A",
    kelas: "Kelas A",
  },
  "sari.wulandari@paudgembira.sch.id": {
    nama: "Sari Wulandari",
    inisial: "SW",
    email: "sari.wulandari@paudgembira.sch.id",
    username: "bu.sari",
    peran: "kepala_paud",
    roleLabel: "Kepala PAUD",
    kelas: "Semua Kelas",
  },
  "operator@paudgembira.sch.id": {
    nama: "Operator PAUD",
    inisial: "OP",
    email: "operator@paudgembira.sch.id",
    username: "operator",
    peran: "operator",
    roleLabel: "Operator PAUD",
    kelas: "Semua Kelas",
  },
};

export function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "PG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function buildProfileFromEmail(
  emailRaw: string,
  peranOverride?: UserRole,
  authMode: "supabase" | "demo" = "demo",
  namaOverride?: string,
  kelasOverride?: string,
  usernameOverride?: string
): ActiveUserProfile {
  const email = emailRaw.trim().toLowerCase();
  const known = KNOWN_PROFILES[email];
  const peran: UserRole = peranOverride ?? known?.peran ?? "guru";
  const username =
    usernameOverride?.trim() ||
    known?.username ||
    email.split("@")[0] ||
    "pengguna";

  const defaultName =
    namaOverride?.trim() ||
    known?.nama ||
    (peran === "kepala_paud"
      ? "Kepala PAUD RW 06"
      : peran === "operator"
        ? "Operator PAUD"
        : `Bu ${username.charAt(0).toUpperCase()}${username.slice(1)}`);

  const kelas = kelasOverride?.trim() || known?.kelas || "Belum ditentukan";
  const roleLabel =
    peran === "kepala_paud"
      ? "Kepala PAUD"
      : peran === "operator"
        ? "Operator PAUD"
        : `Guru Mengajar · ${kelas}`;

  return {
    nama: defaultName,
    inisial: computeInitials(defaultName),
    email,
    username,
    peran,
    roleLabel,
    kelas,
    authMode,
  };
}

export function getDefaultProfileForRole(role: UserRole): ActiveUserProfile {
  if (role === "kepala_paud") {
    return { ...KNOWN_PROFILES["kepsek06@gmail.com"], authMode: "demo" };
  }
  if (role === "operator") {
    return { ...KNOWN_PROFILES["adminpaud@gmail.com"], authMode: "demo" };
  }
  return { ...KNOWN_PROFILES["marsuli@gmail.com"], authMode: "demo" };
}

export function saveActiveUserProfile(profile: ActiveUserProfile): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

export function clearSessionExpiry(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_EXPIRY_STORAGE_KEY);
}

export function getSessionExpiresAt(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SESSION_EXPIRY_STORAGE_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function setSessionExpiresAt(expiresAtMs: number): void {
  if (typeof window === "undefined") return;
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= 0) return;
  window.localStorage.setItem(SESSION_EXPIRY_STORAGE_KEY, String(expiresAtMs));
}

export function startTimedSessionIfRequired(
  role: UserRole,
  startedAtMs = Date.now()
): number | null {
  if (typeof window === "undefined") return null;
  if (!isRoleSubjectToSessionTimeout(role)) {
    clearSessionExpiry();
    return null;
  }
  const expiresAt = startedAtMs + ADMIN_SESSION_DURATION_MS;
  setSessionExpiresAt(expiresAt);
  return expiresAt;
}

export function ensureTimedSessionInitialized(
  role: UserRole,
  fallbackStartedAtMs?: number | null
): number | null {
  if (typeof window === "undefined") return null;
  if (!isRoleSubjectToSessionTimeout(role)) {
    clearSessionExpiry();
    return null;
  }
  const existing = getSessionExpiresAt();
  if (existing !== null) return existing;
  const baseMs =
    typeof fallbackStartedAtMs === "number" &&
    Number.isFinite(fallbackStartedAtMs) &&
    fallbackStartedAtMs > 0
      ? fallbackStartedAtMs
      : Date.now();
  return startTimedSessionIfRequired(role, baseMs);
}

export function isTimedSessionExpired(
  role?: UserRole | null,
  nowMs = Date.now()
): boolean {
  if (!isRoleSubjectToSessionTimeout(role)) return false;
  const expiresAt = getSessionExpiresAt();
  if (expiresAt === null) return false;
  return nowMs >= expiresAt;
}

export function clearActiveUserProfile(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  clearSessionExpiry();
}

const SENSITIVE_LOCAL_CACHE_KEYS = [
  "pg_anak_list_v2",
  "pg_indikator_list_v2",
  "pg_kegiatan_list_v2",
  "pg_observasi_list_v2",
  "pg_anekdot_list_v2",
  "pg_karya_list_v2",
  "pg_rapor_list_v2",
  "pg_kepala_reminders_v1",
  "pg_templat_anekdot_v1",
];

/**
 * Membersihkan cache biodata anak, observasi, anekdot, karya, dan rapor di perangkat
 * saat logout agar tidak tertinggal pada perangkat bersama.
 * Untuk Guru (preservePendingOfflineQueue = true), antrean offline "pending" dipertahankan
 * jika masih ada catatan yang belum tersinkron.
 */
export async function clearSensitiveLocalCaches(options?: {
  preservePendingOfflineQueue?: boolean;
}): Promise<void> {
  if (typeof window === "undefined") return;

  for (const key of SENSITIVE_LOCAL_CACHE_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore storage quota/security errors
    }
  }

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("pg_notif_read_v1_")) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }

  try {
    const sessionKeysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith("pg_ortu_dob_")) {
        sessionKeysToRemove.push(k);
      }
    }
    for (const k of sessionKeysToRemove) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
    // ignore
  }

  try {
    const { offlineDb } = await import("@/lib/offline/db");
    if (options?.preservePendingOfflineQueue) {
      const pendingCount = await offlineDb.syncQueue
        .where("status")
        .equals("pending")
        .count();
      if (pendingCount === 0) {
        await offlineDb.syncQueue.clear();
      } else {
        await offlineDb.syncQueue.where("status").notEqual("pending").delete();
      }
    } else {
      await offlineDb.syncQueue.clear();
    }
  } catch {
    // ignore IndexedDB unavailability
  }
}

export function getStoredActiveUserProfile(): ActiveUserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveUserProfile;
    if (!parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadActiveUserProfile(fallbackRole: UserRole = "guru"): ActiveUserProfile {
  if (typeof window === "undefined") {
    return getDefaultProfileForRole(fallbackRole);
  }
  const stored = getStoredActiveUserProfile();
  return stored ?? getDefaultProfileForRole(fallbackRole);
}

export async function refreshActiveUserProfileFromSupabase(): Promise<ActiveUserProfile | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createClient();
  if (!supabase) return null;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return null;

    let { data: penggunaRow } = await supabase
      .from("pengguna")
      .select("id_pengguna, username, email, password, peran, status_aktif")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (!penggunaRow) {
      const { data: byEmail } = await supabase
        .from("pengguna")
        .select("id_pengguna, auth_user_id, username, email, password, peran, status_aktif")
        .ilike("email", user.email)
        .maybeSingle();
      if (byEmail && !byEmail.auth_user_id) {
        await supabase
          .from("pengguna")
          .update({ auth_user_id: user.id })
          .eq("id_pengguna", byEmail.id_pengguna);
      }
      penggunaRow = byEmail ?? null;
    }

    // Jika akun dihapus dari public.pengguna atau dinonaktifkan oleh Operator, otomatis akhiri sesi
    if (!penggunaRow || penggunaRow.status_aktif === false) {
      clearActiveUserProfile();
      await clearSensitiveLocalCaches({ preservePendingOfflineQueue: false });
      await fetch("/api/auth/session-window", { method: "DELETE" }).catch(() => {});
      await supabase.auth.signOut();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("pg-account-disabled"));
      }
      return null;
    }

    const encodedDisplayName =
      penggunaRow?.password &&
      penggunaRow.password.startsWith("managed-by-supabase-auth::")
        ? penggunaRow.password.slice("managed-by-supabase-auth::".length).trim()
        : undefined;

    let namaPenggunaAtauGuru: string | undefined = encodedDisplayName;
    let namaKelas: string | undefined;

    if (penggunaRow?.id_pengguna) {
      const { data: guruRow } = await supabase
        .from("guru")
        .select("id_guru, nama_guru")
        .eq("id_pengguna", penggunaRow.id_pengguna)
        .maybeSingle();

      if (guruRow?.nama_guru) {
        namaPenggunaAtauGuru = guruRow.nama_guru;

        const [{ data: relRows, error: relErr }, { data: legacyKelasRows }] =
          await Promise.all([
            supabase
              .from("guru_kelas")
              .select("id_kelas, kelas(nama_kelas)")
              .eq("id_guru", guruRow.id_guru),
            supabase
              .from("kelas")
              .select("id_kelas, nama_kelas")
              .eq("id_guru", guruRow.id_guru),
          ]);

        const classNames: string[] = [];
        if (!relErr && relRows) {
          for (const r of relRows) {
            const kObj = r.kelas as unknown as { nama_kelas?: string } | null;
            if (kObj?.nama_kelas && !classNames.includes(kObj.nama_kelas)) {
              classNames.push(kObj.nama_kelas);
            }
          }
        }
        for (const lk of legacyKelasRows ?? []) {
          if (lk.nama_kelas && !classNames.includes(lk.nama_kelas)) {
            classNames.push(lk.nama_kelas);
          }
        }

        namaKelas =
          classNames.length > 0 ? classNames.join(", ") : "Belum ditentukan";
      }
    }

    const peran = (penggunaRow?.peran as UserRole | undefined) ?? undefined;
    const profile = buildProfileFromEmail(
      penggunaRow?.email ?? user.email,
      peran,
      "supabase",
      namaPenggunaAtauGuru,
      namaKelas,
      penggunaRow?.username
    );

    if (isRoleSubjectToSessionTimeout(profile.peran)) {
      const lastSignInMs = user.last_sign_in_at
        ? Date.parse(user.last_sign_in_at)
        : null;
      ensureTimedSessionInitialized(
        profile.peran,
        lastSignInMs && Number.isFinite(lastSignInMs) ? lastSignInMs : null
      );
      if (isTimedSessionExpired(profile.peran)) {
        clearActiveUserProfile();
        await clearSensitiveLocalCaches({ preservePendingOfflineQueue: false });
        await fetch("/api/auth/session-window", { method: "DELETE" }).catch(() => {});
        await supabase.auth.signOut();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("pg-session-expired"));
        }
        return null;
      }
    } else {
      clearSessionExpiry();
    }

    saveActiveUserProfile(profile);
    return profile;
  } catch {
    return null;
  }
}
