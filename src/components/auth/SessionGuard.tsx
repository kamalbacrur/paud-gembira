"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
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
 * Jika sesi kosong/kedaluwarsa (misalnya membuka URL langsung tanpa login),
 * pengguna otomatis diarahkan ke /masuk agar tidak terjebak error "Sesi Supabase belum aktif".
 */
export function SessionGuard() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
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

        // Coba segarkan sesi sekali sebelum menyatakan tidak aktif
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
  }, [pathname, router]);

  return null;
}
