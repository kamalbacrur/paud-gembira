import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRouteSupabaseClient } from "@/lib/supabase/serverAdmin";
import {
  ADMIN_SESSION_COOKIE_NAME,
  createSignedAdminSessionToken,
  getAdminSessionCookieOptions,
  verifySignedAdminSessionToken,
} from "@/lib/security/sessionCookie";
import {
  ADMIN_SESSION_DURATION_MS,
  isRoleSubjectToSessionTimeout,
  type UserRole,
} from "@/lib/auth/sessionProfile";

/**
 * GET /api/auth/session-window
 * Memverifikasi batas sesi 24 jam Operator & Kepala PAUD lewat cookie HttpOnly
 * bertanda-tangan HMAC di sisi server (kebal terhadap modifikasi localStorage).
 * Role Guru selalu mengembalikan exempt: true.
 */
export async function GET() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  const check = verifySignedAdminSessionToken(rawToken);

  if (check.present && (!check.validSignature || check.expired)) {
    const resp = NextResponse.json({
      valid: false,
      expired: true,
      exempt: false,
    });
    resp.cookies.set(
      ADMIN_SESSION_COOKIE_NAME,
      "",
      getAdminSessionCookieOptions()
    );
    return resp;
  }

  if (check.present && check.validSignature && !check.expired) {
    return NextResponse.json({
      valid: true,
      expired: false,
      exempt: false,
      role: check.role,
      expiresAt: check.expiresAt,
    });
  }

  // Cookie belum ada (misal user sudah login sebelum fitur ini aktif):
  // periksa role & last_sign_in_at dari Supabase Auth lalu pasang cookie HttpOnly.
  const routeCtx = await createRouteSupabaseClient();
  if (!routeCtx) {
    return NextResponse.json({ valid: true, expired: false, exempt: true });
  }

  const { supabase } = routeCtx;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ valid: false, expired: false, exempt: false });
  }

  const { data: penggunaRow } = await supabase
    .from("pengguna")
    .select("peran")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const role = (penggunaRow?.peran as UserRole | undefined) ?? null;
  if (!isRoleSubjectToSessionTimeout(role)) {
    const resp = NextResponse.json({
      valid: true,
      expired: false,
      exempt: true,
      role: role ?? "guru",
    });
    resp.cookies.set(
      ADMIN_SESSION_COOKIE_NAME,
      "",
      getAdminSessionCookieOptions()
    );
    return resp;
  }

  const lastSignInMs = user.last_sign_in_at
    ? Date.parse(user.last_sign_in_at)
    : Date.now();
  const baseMs = Number.isFinite(lastSignInMs) ? lastSignInMs : Date.now();
  if (Date.now() >= baseMs + ADMIN_SESSION_DURATION_MS) {
    await supabase.auth.signOut().catch(() => {});
    const resp = NextResponse.json({
      valid: false,
      expired: true,
      exempt: false,
      role,
    });
    resp.cookies.set(
      ADMIN_SESSION_COOKIE_NAME,
      "",
      getAdminSessionCookieOptions()
    );
    return resp;
  }

  const created = createSignedAdminSessionToken(role as UserRole, baseMs);
  const resp = NextResponse.json({
    valid: true,
    expired: false,
    exempt: false,
    role,
    expiresAt: created?.expiresAt ?? null,
  });
  if (created) {
    resp.cookies.set(
      ADMIN_SESSION_COOKIE_NAME,
      created.token,
      getAdminSessionCookieOptions(created.expiresAt)
    );
  }
  return resp;
}

/**
 * DELETE /api/auth/session-window
 * Menghapus cookie sesi admin saat logout.
 */
export async function DELETE() {
  const resp = NextResponse.json({ cleared: true });
  resp.cookies.set(
    ADMIN_SESSION_COOKIE_NAME,
    "",
    getAdminSessionCookieOptions()
  );
  return resp;
}
