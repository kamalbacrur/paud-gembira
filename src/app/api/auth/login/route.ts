import { NextResponse } from "next/server";
import { createRouteSupabaseClient } from "@/lib/supabase/serverAdmin";
import { checkRateLimit, extractClientIp } from "@/lib/security/rateLimiter";
import {
  ADMIN_SESSION_COOKIE_NAME,
  createSignedAdminSessionToken,
  getAdminSessionCookieOptions,
} from "@/lib/security/sessionCookie";
import {
  buildProfileFromEmail,
  type UserRole,
} from "@/lib/auth/sessionProfile";

const USERNAME_EMAIL_MAP: Record<string, string> = {
  marsuli: "marsuli@gmail.com",
  "bu marsuli": "marsuli@gmail.com",
  fitri: "fitri@gmail.com",
  "bu fitri": "fitri@gmail.com",
  eka: "eka@gmail.com",
  "bu eka": "eka@gmail.com",
  ade: "ade@gmail.com",
  "bu ade": "ade@gmail.com",
  handarti: "handarti@gmail.com",
  "bu handarti": "handarti@gmail.com",
  adminpaud: "adminpaud@gmail.com",
  "operator paud": "adminpaud@gmail.com",
  kepsek06: "kepsek06@gmail.com",
  "kepala paud": "kepsek06@gmail.com",
};

function buildServerGuruInternalEmail(nama: string): string {
  const slug = nama
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  return `${slug || "guru"}.pg06@gmail.com`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      identifier?: string;
      password?: string;
    } | null;

    const trimmedUser = String(body?.identifier ?? "").trim();
    const trimmedPass = String(body?.password ?? "").trim();

    if (!trimmedUser || !trimmedPass) {
      return NextResponse.json(
        {
          ok: false,
          code: "validation",
          title: "Data masuk belum lengkap",
          description: "Nama lengkap / nama pengguna dan kata sandi wajib diisi.",
        },
        { status: 400 }
      );
    }

    const clientIp = extractClientIp(request);
    const lowerUser = trimmedUser.toLowerCase();
    const ipLimit = checkRateLimit(`login:ip:${clientIp}`, 20, 5 * 60_000);
    const userLimit = checkRateLimit(
      `login:id:${clientIp}:${lowerUser}`,
      8,
      5 * 60_000
    );

    if (!ipLimit.allowed || !userLimit.allowed) {
      const waitSec = Math.max(ipLimit.retryAfterSec, userLimit.retryAfterSec);
      const waitMin = Math.max(1, Math.ceil(waitSec / 60));
      return NextResponse.json(
        {
          ok: false,
          code: "rate_limited",
          title: "Terlalu banyak percobaan masuk",
          description: `Demi keamanan akun, coba masuk kembali dalam ${waitMin} menit.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(waitSec) },
        }
      );
    }

    const routeCtx = await createRouteSupabaseClient();
    if (!routeCtx) {
      return NextResponse.json(
        {
          ok: false,
          code: "config",
          title: "Koneksi database belum dikonfigurasi",
          description:
            "Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY sudah terpasang di environment.",
        },
        { status: 500 }
      );
    }

    const { supabase, pendingCookies } = routeCtx;

    // Resolusi identifier -> email internal HANYA terjadi di sisi server
    // sehingga email internal tidak pernah bocor ke browser saat login gagal.
    let email = trimmedUser.includes("@") ? lowerUser : "";
    if (!email) {
      const { data: rpcEmail } = await supabase.rpc("resolve_login_email", {
        p_identifier: trimmedUser,
      });
      if (typeof rpcEmail === "string" && rpcEmail.includes("@")) {
        email = rpcEmail.trim().toLowerCase();
      } else if (USERNAME_EMAIL_MAP[lowerUser]) {
        email = USERNAME_EMAIL_MAP[lowerUser];
      } else {
        email = buildServerGuruInternalEmail(trimmedUser);
      }
    }

    let { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: trimmedPass,
    });

    if (
      (error || !data.user) &&
      !trimmedUser.includes("@") &&
      !email.endsWith("@gmail.com")
    ) {
      const legacyEmail = `${lowerUser.replace(/\s+/g, "")}@gmail.com`;
      const retry = await supabase.auth.signInWithPassword({
        email: legacyEmail,
        password: trimmedPass,
      });
      if (!retry.error && retry.data.user) {
        email = legacyEmail;
        data = retry.data;
        error = null;
      }
    }

    if (error || !data.user) {
      if (error?.message?.toLowerCase().includes("email not confirmed")) {
        return NextResponse.json(
          {
            ok: false,
            code: "unconfirmed",
            title: "Akun belum dikonfirmasi",
            description:
              "Buka Supabase → Authentication → Users, lalu pastikan akun sudah terkonfirmasi (Auto Confirm User).",
          },
          { status: 403 }
        );
      }

      // Pesan generik seragam untuk mencegah enumerasi akun
      return NextResponse.json(
        {
          ok: false,
          code: "mismatch",
          title: "Nama lengkap atau kata sandi belum cocok",
          description:
            "Pastikan nama lengkap (contoh: Bu Marsuli) dan kata sandi sesuai dengan yang didaftarkan oleh Operator PAUD.",
        },
        { status: 401 }
      );
    }

    let { data: profile } = await supabase
      .from("pengguna")
      .select(
        "id_pengguna, auth_user_id, username, password, status_aktif, peran, email"
      )
      .eq("auth_user_id", data.user.id)
      .maybeSingle();

    if (!profile) {
      const { data: profileByEmail } = await supabase
        .from("pengguna")
        .select(
          "id_pengguna, auth_user_id, username, password, status_aktif, peran, email"
        )
        .ilike("email", data.user.email ?? email)
        .maybeSingle();
      if (profileByEmail && !profileByEmail.auth_user_id) {
        await supabase
          .from("pengguna")
          .update({ auth_user_id: data.user.id })
          .eq("id_pengguna", profileByEmail.id_pengguna);
      }
      profile = profileByEmail ?? null;
    }

    // Tolak login jika akun sudah dihapus dari public.pengguna atau dinonaktifkan Operator
    if (!profile || profile.status_aktif === false) {
      await supabase.auth.signOut();
      const resp = NextResponse.json(
        {
          ok: false,
          code: "disabled",
          title: !profile
            ? "Akun tidak lagi terdaftar"
            : "Akun sedang dinonaktifkan",
          description: !profile
            ? "Akun ini sudah dihapus dari daftar pengguna PAUD Gembira. Hubungi Operator sekolah jika memerlukan akses kembali."
            : "Akun ini sedang dinonaktifkan oleh Operator PAUD. Hubungi Operator sekolah untuk mengaktifkannya kembali.",
        },
        { status: 403 }
      );
      resp.cookies.set(
        ADMIN_SESSION_COOKIE_NAME,
        "",
        getAdminSessionCookieOptions()
      );
      return resp;
    }

    const encodedDisplayName =
      profile?.password &&
      profile.password.startsWith("managed-by-supabase-auth::")
        ? profile.password.slice("managed-by-supabase-auth::".length).trim()
        : undefined;

    let namaGuru: string | undefined = encodedDisplayName;
    let namaKelas: string | undefined;
    if (profile?.id_pengguna) {
      const { data: guruRow } = await supabase
        .from("guru")
        .select("id_guru, nama_guru")
        .eq("id_pengguna", profile.id_pengguna)
        .maybeSingle();
      if (guruRow?.nama_guru) {
        namaGuru = guruRow.nama_guru;
        const { data: kelasRow } = await supabase
          .from("kelas")
          .select("nama_kelas")
          .eq("id_guru", guruRow.id_guru)
          .limit(1)
          .maybeSingle();
        namaKelas = kelasRow?.nama_kelas || "Belum ditentukan";
      }
    }

    const resolvedRole: UserRole =
      (profile?.peran as UserRole | undefined) ??
      (email === "kepsek06@gmail.com"
        ? "kepala_paud"
        : email === "adminpaud@gmail.com"
          ? "operator"
          : "guru");

    const activeProfile = buildProfileFromEmail(
      profile?.email ?? data.user.email ?? email,
      resolvedRole,
      "supabase",
      namaGuru,
      namaKelas,
      profile?.username
    );

    const signedSession = createSignedAdminSessionToken(resolvedRole);

    const response = NextResponse.json({
      ok: true,
      profile: activeProfile,
      expiresAt: signedSession?.expiresAt ?? null,
    });

    for (const c of pendingCookies) {
      response.cookies.set(c.name, c.value, c.options);
    }

    if (signedSession) {
      response.cookies.set(
        ADMIN_SESSION_COOKIE_NAME,
        signedSession.token,
        getAdminSessionCookieOptions(signedSession.expiresAt)
      );
    } else {
      response.cookies.set(
        ADMIN_SESSION_COOKIE_NAME,
        "",
        getAdminSessionCookieOptions()
      );
    }

    return response;
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "server_error",
        title: "Terjadi gangguan sementara",
        description: "Silakan muat ulang halaman lalu coba masuk kembali.",
      },
      { status: 500 }
    );
  }
}
