import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  getAllowedRolesForPath,
  getHomeRouteForRole,
  isRoleAllowedOnPath,
} from "@/lib/auth/rbac";
import {
  ADMIN_SESSION_COOKIE_NAME,
  getAdminSessionCookieOptions,
  verifySignedAdminSessionToken,
} from "@/lib/security/sessionCookie";
import {
  isRoleSubjectToSessionTimeout,
  type UserRole,
} from "@/lib/auth/sessionProfile";

/**
 * Next.js 16 Server Proxy — RBAC per Role & Penegakan Sesi 24 Jam Operator/Kepala PAUD.
 * Berjalan di server sebelum halaman terproteksi dirender.
 */
export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const allowedRoles = getAllowedRolesForPath(pathname);

  // Lewati rute publik & aset statis
  if (allowedRoles === null) {
    return NextResponse.next();
  }

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const loginUrl = new URL("/masuk", request.url);
      return NextResponse.redirect(loginUrl);
    }

    // Ambil peran & status_aktif resmi dari database (tidak percaya localStorage/URL)
    let { data: pengguna } = await supabase
      .from("pengguna")
      .select("peran, status_aktif")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (!pengguna && user.email) {
      const { data: byEmail } = await supabase
        .from("pengguna")
        .select("peran, status_aktif")
        .ilike("email", user.email)
        .maybeSingle();
      pengguna = byEmail ?? null;
    }

    // Tolak akun yang telah dihapus dari public.pengguna atau dinonaktifkan
    if (!pengguna || pengguna.status_aktif !== true) {
      await supabase.auth.signOut().catch(() => {});
      const redirect = NextResponse.redirect(new URL("/masuk", request.url));
      redirect.cookies.set(
        ADMIN_SESSION_COOKIE_NAME,
        "",
        getAdminSessionCookieOptions()
      );
      return redirect;
    }

    const actualRole = pengguna.peran as UserRole;

    // Penegakan batas sesi 24 jam server-side khusus Operator & Kepala PAUD (Guru dikecualikan)
    if (isRoleSubjectToSessionTimeout(actualRole)) {
      const rawToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
      const tokenCheck = verifySignedAdminSessionToken(rawToken);
      if (tokenCheck.present && (!tokenCheck.validSignature || tokenCheck.expired)) {
        await supabase.auth.signOut().catch(() => {});
        const expiredUrl = new URL("/masuk?alasan=sesi-berakhir", request.url);
        const redirect = NextResponse.redirect(expiredUrl);
        redirect.cookies.set(
          ADMIN_SESSION_COOKIE_NAME,
          "",
          getAdminSessionCookieOptions()
        );
        return redirect;
      }
    }

    // Penegakan RBAC: arahkan ke beranda role masing-masing jika mencoba membuka rute role lain
    if (!isRoleAllowedOnPath(pathname, actualRole)) {
      const homeUrl = new URL(getHomeRouteForRole(actualRole), request.url);
      return NextResponse.redirect(homeUrl);
    }

    return response;
  } catch {
    // Jika terjadi gangguan jaringan sementara ke Supabase, biarkan SessionGuard client menangani
    return response;
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.png|manifest\\.json|sw\\.js|icons/|images/|api/).*)",
  ],
};
