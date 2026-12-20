import { NextResponse } from "next/server";
import {
  createRouteSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/serverAdmin";

/**
 * POST /api/admin/delete-auth-user
 * Menghapus user dari Supabase `auth.users` lewat Admin API (service_role)
 * khusus Operator aktif, agar akun yang dihapus di CMS benar-benar tercabut aksesnya.
 */
export async function POST(request: Request) {
  try {
    const adminClient = createServiceRoleClient();
    if (!adminClient) {
      return NextResponse.json(
        { ok: false, skipped: true },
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
          errorMessage: "Hanya Operator PAUD aktif yang dapat menghapus akun auth.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      authUserId?: string;
    } | null;
    const authUserId = String(body?.authUserId ?? "").trim();

    if (!authUserId || authUserId === user.id) {
      return NextResponse.json(
        { ok: false, errorMessage: "Target auth user tidak valid." },
        { status: 400 }
      );
    }

    const { error } = await adminClient.auth.admin.deleteUser(authUserId);
    if (error) {
      return NextResponse.json(
        { ok: false, errorMessage: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, errorMessage: "Gagal menghapus akun auth di server." },
      { status: 500 }
    );
  }
}
