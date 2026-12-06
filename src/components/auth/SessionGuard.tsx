"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { clearActiveUserProfile } from "@/lib/auth/sessionProfile";

const PUBLIC_ROUTE_PREFIXES = ["/masuk", "/lupa-kata-sandi", "/portofolio"];

function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Memastikan halaman terproteksi memiliki sesi Supabase aktif saat online.
 * Membaca window.location.pathname di dalam useEffect (tanpa usePathname)
 * agar aman terhadap static prerendering Next.js 16 pada rute dinamis.
 */
export function SessionGuard() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const pathname = window.location.pathname;
    if (!pathname || isPublicPath(pathname)) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    if (!supabase) return;

    let cancelled = false;

    const verifySession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user) return;

        const { data: refreshed } = await supabase.auth.refreshSession();
        if (refreshed.session?.user) return;

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) return;

        if (!cancelled) {
          clearActiveUserProfile();
          router.replace("/masuk");
        }
      } catch {
        // Biarkan jika terjadi gangguan jaringan sementara
      }
    };

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
