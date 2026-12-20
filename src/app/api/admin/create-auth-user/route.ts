import { NextResponse } from "next/server";
import {
  createRouteSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/serverAdmin";

/**
 * POST /api/admin/create-auth-user
 * Membuat akun Supabase Auth lewat Admin API (service_role) khusus Operator aktif,
 * sehingga pendaftaran publik (public signUp) di Supabase Auth dapat dimatikan.
 * Mengembalikan fallbackRequired: true bila SUPABASE_SERVICE_ROLE_KEY belum diset di lokal.
 */
export async function POST(request: Request) {
  try {
    const adminClient = createServiceRoleClient();
    if (!adminClient) {
      return NextResponse.json(
        { ok: false, fallbackRequired: true },
        { status: 501 }
      );
    }

    const routeCtx = await createRouteSupabaseClient();
    if (!routeCtx) {
      return NextResponse.json(
        { ok: false, errorMessage: "Konfigurasi Supabase belum tersedia." },
        { status: 500 }
      );
    }

    const { supabase } = routeCtx;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, errorMessage: "Sesi Operator tidak valid." },
        { status: 401 }
      );
    }

    const { data: caller } = await supabase
      .from("pengguna")
      .select("peran, status_aktif")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (!caller || caller.peran !== "operator" || caller.status_aktif !== true) {
      return NextResponse.json(
        {
          ok: false,
          errorMessage: "Hanya Operator PAUD aktif yang dapat membuat akun baru.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      email?: string;
      password?: string;
      nama?: string;
      peran?: string;
    } | null;

    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "").trim();
    const nama = String(body?.nama ?? "").trim();
    const peran = String(body?.peran ?? "guru").trim();

    if (!email || !password || password.length < 6) {
      return NextResponse.json(
        {
          ok: false,
          errorMessage: "Email dan kata sandi awal (minimal 6 karakter) wajib diisi.",
        },
        { status: 400 }
      );
    }

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: nama,
        role: peran,
      },
    });

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes("already") || lower.includes("registered")) {
        return NextResponse.json({ ok: true, alreadyExists: true });
      }
      return NextResponse.json(
        { ok: false, errorMessage: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      authUserId: data.user?.id,
      needsEmailConfirm: false,
    });
  } catch {
    return NextResponse.json(
      { ok: false, errorMessage: "Gagal membuat akun auth di server." },
      { status: 500 }
    );
  }
}
