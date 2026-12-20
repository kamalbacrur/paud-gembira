import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export interface PendingCookie {
  name: string;
  value: string;
  options: CookieOptions;
}

export function getServerSupabaseEnv() {
  return {
    url: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim(),
    anonKey: (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim(),
    serviceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim(),
  };
}

export async function createRouteSupabaseClient() {
  const { url, anonKey } = getServerSupabaseEnv();
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();
  const pendingCookies: PendingCookie[] = [];

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const item of cookiesToSet) {
          pendingCookies.push(item);
          try {
            cookieStore.set(item.name, item.value, item.options);
          } catch {
            // Route response will attach pendingCookies explicitly
          }
        }
      },
    },
  });

  return { supabase, pendingCookies };
}

/**
 * Client server-side opsional dengan SUPABASE_SERVICE_ROLE_KEY.
 * Mengembalikan null secara aman jika key belum dipasang di environment lokal.
 */
export function createServiceRoleClient() {
  const { url, serviceRoleKey } = getServerSupabaseEnv();
  if (!url || !serviceRoleKey) return null;
  return createSupabaseJsClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
