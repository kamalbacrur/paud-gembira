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
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  saveActiveUserProfile,
  setSessionExpiresAt,
  startTimedSessionIfRequired,
  type ActiveUserProfile,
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
      if (!isSupabaseConfigured()) {
        setAlertState({
          type: "mismatch",
          title: "Koneksi database belum dikonfigurasi",
          description:
            "Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY sudah terpasang di environment.",
        });
        return;
      }

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: trimmedUser,
          password: trimmedPass,
        }),
      });

      const result = (await response.json().catch(() => null)) as
        | {
            ok: true;
            profile: ActiveUserProfile;
            expiresAt: number | null;
          }
        | {
            ok: false;
            code?: string;
            title?: string;
            description?: string;
          }
        | null;

      if (!response.ok || !result || !result.ok) {
        const code = result && !result.ok ? result.code : "mismatch";
        const alertType = code === "disabled" ? "disabled" : "mismatch";
        setAlertState({
          type: alertType,
          title:
            (result && !result.ok && result.title) ||
            "Nama lengkap atau kata sandi belum cocok",
          description:
            (result && !result.ok && result.description) ||
            "Pastikan nama lengkap (contoh: Bu Marsuli) dan kata sandi sesuai dengan yang didaftarkan oleh Operator PAUD.",
        });
        if (code === "mismatch") {
          setPasswordError("Kata sandi tidak cocok dengan akun yang terdaftar");
        }
        return;
      }

      const activeProfile = result.profile;
      saveActiveUserProfile(activeProfile);
      if (typeof result.expiresAt === "number" && Number.isFinite(result.expiresAt)) {
        setSessionExpiresAt(result.expiresAt);
      } else {
        startTimedSessionIfRequired(activeProfile.peran);
      }

      if (activeProfile.peran === "kepala_paud") {
        router.push("/kepala");
        return;
      }
      if (activeProfile.peran === "operator") {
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
              Demi keamanan data anak, sesi Operator dan Kepala PAUD berakhir otomatis
              setelah 24 jam. Silakan masuk kembali untuk melanjutkan.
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
