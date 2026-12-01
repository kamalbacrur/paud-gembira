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

export function clearActiveUserProfile(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function loadActiveUserProfile(fallbackRole: UserRole = "guru"): ActiveUserProfile {
  if (typeof window === "undefined") {
    return getDefaultProfileForRole(fallbackRole);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProfileForRole(fallbackRole);
    const parsed = JSON.parse(raw) as ActiveUserProfile;
    if (!parsed?.email) return getDefaultProfileForRole(fallbackRole);
    return parsed;
  } catch {
    return getDefaultProfileForRole(fallbackRole);
  }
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

    // Jika akun dinonaktifkan oleh Operator, otomatis akhiri sesi
    if (penggunaRow && penggunaRow.status_aktif === false) {
      clearActiveUserProfile();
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
    saveActiveUserProfile(profile);
    return profile;
  } catch {
    return null;
  }
}
