"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  getHomeRouteForRole,
  isPublicAppPath,
  isRoleAllowedOnPath,
} from "@/lib/auth/rbac";
import {
  clearActiveUserProfile,
  clearSensitiveLocalCaches,
  clearSessionExpiry,
  ensureTimedSessionInitialized,
  getSessionExpiresAt,
  getStoredActiveUserProfile,
  isRoleSubjectToSessionTimeout,
  isTimedSessionExpired,
  SESSION_EXPIRY_STORAGE_KEY,
  setSessionExpiresAt,
  type UserRole,
} from "@/lib/auth/sessionProfile";

const EXPIRY_POLL_INTERVAL_MS = 60_000;

function inferTimedRoleFromPath(pathname: string): UserRole | null {
  if (pathname === "/operator" || pathname.startsWith("/operator/")) {
    return "operator";
  }
  if (pathname === "/kepala" || pathname.startsWith("/kepala/")) {
    return "kepala_paud";
  }
  return null;
}

/**
 * Memastikan halaman terproteksi memiliki sesi Supabase aktif saat online,
 * sekaligus menerapkan batas sesi otomatis 24 jam khusus untuk role
 * Operator & Kepala PAUD (role Guru dikecualikan).
 *
 * Membaca window.location.pathname di dalam useEffect (tanpa usePathname)
 * agar aman terhadap static prerendering Next.js 16 pada rute dinamis.
 */
export function SessionGuard() {
  const router = useRouter();
  const isLoggingOutRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const pathname = window.location.pathname;
    if (!pathname || isPublicAppPath(pathname)) return;

    let cancelled = false;
    let expiryTimerId: ReturnType<typeof setTimeout> | null = null;
    const storedProfile = getStoredActiveUserProfile();
    let activeRole: UserRole | null =
      storedProfile?.peran ?? inferTimedRoleFromPath(pathname);

    // Cek cepat RBAC client-side bila profil lokal sudah diketahui tidak berhak di rute ini
    if (storedProfile?.peran && !isRoleAllowedOnPath(pathname, storedProfile.peran)) {
      router.replace(getHomeRouteForRole(storedProfile.peran));
      return;
    }

    const clearTimer = () => {
      if (expiryTimerId !== null) {
        clearTimeout(expiryTimerId);
        expiryTimerId = null;
      }
    };

    const forceTimeoutLogout = async () => {
      if (cancelled || isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;
      clearTimer();
      clearActiveUserProfile();
      await clearSensitiveLocalCaches({ preservePendingOfflineQueue: false });
      await fetch("/api/auth/session-window", { method: "DELETE" }).catch(() => {});
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        if (supabase) {
          await supabase.auth.signOut().catch(() => {});
        }
      }
      if (!cancelled) {
        router.replace("/masuk?alasan=sesi-berakhir");
      }
    };

    const armExpiryTimer = (role: UserRole | null) => {
      clearTimer();
      if (!isRoleSubjectToSessionTimeout(role)) return;
      const expiresAt = getSessionExpiresAt();
      if (expiresAt === null) return;
      const remainingMs = expiresAt - Date.now();
      if (remainingMs <= 0) {
        void forceTimeoutLogout();
        return;
      }
      expiryTimerId = setTimeout(() => {
        if (isTimedSessionExpired(role)) {
          void forceTimeoutLogout();
        }
      }, Math.min(remainingMs, 2_147_483_647));
    };

    const checkTimedSession = (roleOverride?: UserRole | null): boolean => {
      const role =
        roleOverride ??
        getStoredActiveUserProfile()?.peran ??
        activeRole ??
        inferTimedRoleFromPath(pathname);
      activeRole = role;

      if (!isRoleSubjectToSessionTimeout(role)) {
        if (role === "guru") clearSessionExpiry();
        clearTimer();
        return false;
      }

      if (isTimedSessionExpired(role)) {
        void forceTimeoutLogout();
        return true;
      }

      armExpiryTimer(role);
      return false;
    };

    // 1. Cek segera saat halaman dimuat (berlaku juga saat offline untuk Operator/Kepala)
    if (checkTimedSession(activeRole)) {
      return () => {
        cancelled = true;
        clearTimer();
      };
    }

    // 2. Pantau terus jika tab dibiarkan terbuka melewati 24 jam atau setelah laptop sleep
    const pollId = setInterval(() => {
      checkTimedSession();
    }, EXPIRY_POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      checkTimedSession();
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SESSION_EXPIRY_STORAGE_KEY || event.key === null) {
        if (
          isRoleSubjectToSessionTimeout(activeRole) &&
          event.newValue === null &&
          !getStoredActiveUserProfile()
        ) {
          void forceTimeoutLogout();
          return;
        }
        checkTimedSession();
      }
    };

    const handleSessionExpiredEvent = () => {
      void forceTimeoutLogout();
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("pg-session-expired", handleSessionExpiredEvent);

    // 3. Verifikasi sesi Supabase saat online & sinkronkan batas waktu 24 jam
    const verifySession = async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (!isSupabaseConfigured()) return;

      const supabase = createClient();
      if (!supabase) return;

      try {
        let user = (await supabase.auth.getSession()).data.session?.user ?? null;

        if (!user) {
          const { data: refreshed } = await supabase.auth.refreshSession();
          user = refreshed.session?.user ?? null;
        }

        if (!user) {
          const { data } = await supabase.auth.getUser();
          user = data.user ?? null;
        }

        if (!user) {
          if (!cancelled) {
            clearActiveUserProfile();
            await clearSensitiveLocalCaches({
              preservePendingOfflineQueue: activeRole === "guru",
            });
            await fetch("/api/auth/session-window", { method: "DELETE" }).catch(
              () => {}
            );
            router.replace("/masuk");
          }
          return;
        }

        // Verifikasi akun & peran resmi langsung dari tabel public.pengguna
        let { data: penggunaRow } = await supabase
          .from("pengguna")
          .select("peran, status_aktif")
          .eq("auth_user_id", user.id)
          .maybeSingle();

        if (!penggunaRow && user.email) {
          const { data: byEmail } = await supabase
            .from("pengguna")
            .select("peran, status_aktif")
            .ilike("email", user.email)
            .maybeSingle();
          penggunaRow = byEmail ?? null;
        }

        // Tolak akses jika baris pengguna sudah dihapus atau dinonaktifkan Operator
        if (!penggunaRow || penggunaRow.status_aktif !== true) {
          if (!cancelled) {
            clearActiveUserProfile();
            await clearSensitiveLocalCaches({ preservePendingOfflineQueue: false });
            await fetch("/api/auth/session-window", { method: "DELETE" }).catch(
              () => {}
            );
            await supabase.auth.signOut().catch(() => {});
            router.replace("/masuk");
          }
          return;
        }

        const resolvedRole = penggunaRow.peran as UserRole;
        activeRole = resolvedRole;

        // Penegakan RBAC resmi di client: arahkan keluar jika tidak berhak di rute ini
        if (!isRoleAllowedOnPath(pathname, resolvedRole)) {
          if (!cancelled) {
            router.replace(getHomeRouteForRole(resolvedRole));
          }
          return;
        }

        if (isRoleSubjectToSessionTimeout(resolvedRole)) {
          // Verifikasi cookie HttpOnly server-side agar kebal terhadap manipulasi localStorage
          try {
            const winResp = await fetch("/api/auth/session-window", {
              cache: "no-store",
            });
            if (winResp.ok) {
              const winData = (await winResp.json()) as {
                valid?: boolean;
                expired?: boolean;
                expiresAt?: number | null;
              };
              if (winData.expired) {
                void forceTimeoutLogout();
                return;
              }
              if (
                typeof winData.expiresAt === "number" &&
                Number.isFinite(winData.expiresAt)
              ) {
                const localExp = getSessionExpiresAt();
                const authoritativeExp =
                  localExp !== null
                    ? Math.min(localExp, winData.expiresAt)
                    : winData.expiresAt;
                setSessionExpiresAt(authoritativeExp);
              }
            }
          } catch {
            // Jika endpoint sementara tidak terjangkau, lanjutkan fallback lokal
          }

          const lastSignInMs = user.last_sign_in_at
            ? Date.parse(user.last_sign_in_at)
            : null;
          ensureTimedSessionInitialized(
            resolvedRole as UserRole,
            lastSignInMs && Number.isFinite(lastSignInMs) ? lastSignInMs : null
          );
          checkTimedSession(resolvedRole);
        } else if (resolvedRole === "guru") {
          clearSessionExpiry();
          clearTimer();
        }
      } catch {
        // Biarkan jika terjadi gangguan jaringan sementara
      }
    };

    void verifySession();

    return () => {
      cancelled = true;
      clearTimer();
      clearInterval(pollId);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("pg-session-expired", handleSessionExpiredEvent);
    };
  }, [router]);

  return null;
}
