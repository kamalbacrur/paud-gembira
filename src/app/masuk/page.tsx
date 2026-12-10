"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { buildGuruInternalEmail } from "@/lib/supabase/syncService";
import {
  buildProfileFromEmail,
  saveActiveUserProfile,
  type UserRole,
} from "@/lib/auth/sessionProfile";

type AuthScreenMode = "form" | "offline" | "session-expired";

function MasukContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [dismissedSessionExpired, setDismissedSessionExpired] = useState(false);
  const [isOffline, setIsOffline] = useState(() => {
    if (searchParams.get("offline") === "1") return true;
    return typeof navigator !== "undefined" ? !navigator.onLine : false;
  });

  const mode: AuthScreenMode =
    searchParams.get("alasan") === "sesi-berakhir" && !dismissedSessionExpired
      ? "session-expired"
      : isOffline
        ? "offline"
        : "form";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [usernameError, setUsernameError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [alertState, setAlertState] = useState<{
    type: "mismatch" | "disabled";
    title: string;
    description: string;
  } | null>(null);

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  const handleRetryConnection = () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }
    setIsOffline(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUsernameError("");
    setPasswordError("");
    setAlertState(null);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOffline(true);
      return;
    }

    const trimmedUser = username.trim();
    const trimmedPass = password.trim();

    let hasEmptyError = false;
    if (!trimmedUser) {
      setUsernameError("Nama lengkap / nama pengguna belum diisi");
      hasEmptyError = true;
    }
    if (!trimmedPass) {
      setPasswordError("Kata sandi belum diisi");
      hasEmptyError = true;
    }
    if (hasEmptyError) return;

    setIsLoading(true);

    try {
      const lowerUser = trimmedUser.toLowerCase();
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

      if (!isSupabaseConfigured()) {
        setAlertState({
          type: "mismatch",
          title: "Koneksi database belum dikonfigurasi",
          description:
            "Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY sudah terpasang di environment.",
        });
        return;
      }

      const supabase = createClient();
      if (!supabase) {
        setAlertState({
          type: "mismatch",
          title: "Koneksi Supabase tidak tersedia",
          description: "Muat ulang halaman lalu coba masuk kembali.",
        });
        return;
      }

      // Resolusi Nama Lengkap Guru / Username -> email autentikasi internal Supabase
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
          email = buildGuruInternalEmail(trimmedUser);
        }
      }

      let { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: trimmedPass,
      });

      // Fallback kedua jika guru lama belum punya RPC dan mengetik username tanpa "@gmail.com"
      if ((error || !data.user) && !trimmedUser.includes("@") && !email.endsWith("@gmail.com")) {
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
          setAlertState({
            type: "mismatch",
            title: "Akun belum dikonfirmasi",
            description:
              "Buka Supabase → Authentication → Users, lalu pastikan akun sudah terkonfirmasi (Auto Confirm User).",
          });
          return;
        }

        setAlertState({
          type: "mismatch",
          title: "Nama lengkap atau kata sandi belum cocok",
          description:
            "Pastikan nama lengkap (contoh: Bu Marsuli) dan kata sandi sesuai dengan yang didaftarkan oleh Operator PAUD.",
        });
        setPasswordError("Kata sandi tidak cocok dengan akun yang terdaftar");
        return;
      }

      let { data: profile } = await supabase
        .from("pengguna")
        .select("id_pengguna, auth_user_id, username, password, status_aktif, peran, email")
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

      if (profile && profile.status_aktif === false) {
        await supabase.auth.signOut();
        setAlertState({
          type: "disabled",
          title: "Akun sedang dinonaktifkan",
          description:
            "Akun ini sedang dinonaktifkan oleh Operator PAUD. Hubungi Operator sekolah untuk mengaktifkannya kembali.",
        });
        return;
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
          if (kelasRow?.nama_kelas) {
            namaKelas = kelasRow.nama_kelas;
          } else {
            namaKelas = "Belum ditentukan";
          }
        }
      }

      const resolvedRole: UserRole =
        (profile?.peran as UserRole | undefined) ??
        (email === "kepsek06@gmail.com"
          ? "kepala_paud"
          : email === "adminpaud@gmail.com"
            ? "operator"
            : "guru");

      saveActiveUserProfile(
        buildProfileFromEmail(
          profile?.email ?? data.user.email ?? email,
          resolvedRole,
          "supabase",
          namaGuru,
          namaKelas,
          profile?.username
        )
      );

      if (resolvedRole === "kepala_paud") {
        router.push("/kepala");
        return;
      }
      if (resolvedRole === "operator") {
        router.push("/operator");
        return;
      }

      router.push("/beranda");
      return;
    } finally {
      setIsLoading(false);
    }
  };

  // Layar 1.4 Koneksi terputus
  if (mode === "offline") {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center gap-[16px] px-[20px] py-[40px]">
          <div className="size-[96px] rounded-full bg-[#FFF1DB] flex items-center justify-center shrink-0">
            <img src="/icons/wifi-off.svg" alt="" width={44} height={44} />
          </div>
          <h1 className="text-[22px] font-bold leading-[30px] text-[#0E0E0E] text-center max-w-[300px]">
            Koneksi internet terputus
          </h1>
          <p className="text-[16px] leading-[24px] text-[#646464] text-center max-w-[300px]">
            Pastikan HP terhubung ke Wi-Fi atau data seluler, lalu coba lagi.
          </p>
          <div className="w-full pt-[4px]">
            <Button
              type="button"
              onClick={handleRetryConnection}
              leftIcon={
                <img
                  src="/icons/refresh.svg"
                  alt=""
                  width={24}
                  height={24}
                  className="brightness-0 invert"
                />
              }
            >
              Coba Lagi
            </Button>
          </div>
        </div>
      </MobileShell>
    );
  }

  // Layar 1.9 Sesi berakhir
  if (mode === "session-expired") {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center px-[20px] py-[48px]">
          <div className="flex flex-col items-center gap-[12px] w-full">
            <div className="size-[80px] rounded-full bg-[#EEF0FE] flex items-center justify-center shrink-0">
              <img src="/icons/clock.svg" alt="" width={32} height={32} />
            </div>
            <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235] text-center max-w-[300px]">
              Sesi sudah berakhir
            </h1>
            <p className="text-[14px] leading-[20px] text-[#6B7085] text-center max-w-[300px]">
              Demi keamanan data anak, sesi berakhir otomatis setelah 30 menit tidak
              aktif. Catatan yang belum terkirim tetap aman di perangkat.
            </p>
            <div className="w-full pt-[8px]">
              <Button
                type="button"
                onClick={() => {
                  setDismissedSessionExpired(true);
                  router.replace("/masuk");
                }}
              >
                Masuk Lagi
              </Button>
            </div>
          </div>
        </div>
      </MobileShell>
    );
  }

  // Layar 1.1 Masuk, 1.2 Kolom belum diisi, 1.3 Data tidak cocok, 1.8 Akun dinonaktifkan
  const isDisabledState = alertState?.type === "disabled";

  return (
    <div className="min-h-dvh w-full bg-background sm:bg-[#ECEEF4] flex items-stretch sm:items-center justify-center sm:p-6">
      <Card className="w-full sm:max-w-[460px] bg-background sm:bg-card rounded-none sm:rounded-[24px] border-0 sm:border sm:border-border p-0 gap-0 sm:shadow-[0_12px_40px_rgba(14,16,32,0.06)] justify-between">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 flex flex-col justify-between"
        >
          <div className="flex flex-col gap-5 px-5 pt-9 pb-5">
            {/* Header Brand PAUD Gembira */}
            <div className="flex items-center gap-3">
              <img
                src="/images/logo-bkb-paud-gembira.png"
                alt="Logo BKB PAUD Gembira RW 06"
                width={48}
                height={48}
                className="size-12 object-contain shrink-0"
              />
              <div className="flex flex-col">
                <span className="text-[18px] font-semibold leading-[26px] text-foreground">
                  PAUD Gembira
                </span>
                <span className="text-[14px] leading-[20px] text-[#646464]">RW 06</span>
              </div>
            </div>

            {/* Salam Pembuka */}
            <div className="flex flex-col gap-1.5 pt-4">
              <h1 className="text-[28px] font-bold leading-[36px] text-foreground">
                Selamat datang!
              </h1>
              <p className="text-[16px] leading-[24px] text-[#646464]">
                Masuk untuk mulai mencatat perkembangan anak hari ini.
              </p>
            </div>

            {/* Alert 1.3 / 1.8 */}
            {alertState ? (
              <Alert title={alertState.title} description={alertState.description} />
            ) : null}

            {/* Input Nama Lengkap / Nama Pengguna */}
            <Input
              label="Nama lengkap / Nama pengguna"
              name="username"
              autoComplete="username"
              placeholder="Contoh: Bu Marsuli"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (usernameError) setUsernameError("");
              }}
              error={usernameError}
              leftIcon={<img src="/icons/user.svg" alt="" width={24} height={24} />}
            />

            {/* Input Kata Sandi */}
            <Input
              label="Kata sandi"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError("");
              }}
              error={passwordError}
              leftIcon={<img src="/icons/lock.svg" alt="" width={24} height={24} />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="p-0.5 text-[#131927] cursor-pointer"
                >
                  {showPassword ? (
                    <Eye className="size-[22px] text-[#131927]" />
                  ) : (
                    <img src="/icons/eye-off.svg" alt="" width={24} height={24} />
                  )}
                </button>
              }
            />

            {/* Lupa Kata Sandi */}
            <div className="flex justify-end w-full">
              <Link
                href="/lupa-kata-sandi"
                className="text-[16px] font-semibold leading-[20px] text-primary hover:underline"
              >
                Lupa kata sandi?
              </Link>
            </div>

            {/* Tombol Masuk */}
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Memeriksa..." : "Masuk"}
            </Button>
          </div>

          {/* Footer */}
          <div className="px-5 pb-7 pt-3">
            {isDisabledState ? (
              <p className="text-[12px] leading-[16px] text-muted-foreground text-center">
                Butuh bantuan? Hubungi Operator PAUD di{" "}
                <a href="tel:081234567890" className="font-medium text-primary">
                  0812 3456 7890
                </a>
              </p>
            ) : (
              <p className="text-[14px] leading-[20px] text-[#646464] text-center">
                Belum punya akun? Minta operator PAUD untuk membuatkannya.
              </p>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function MasukPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat halaman masuk...
          </div>
        </MobileShell>
      }
    >
      <MasukContent />
    </Suspense>
  );
}
