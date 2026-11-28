"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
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
      setUsernameError("Nama pengguna belum diisi");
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
        fitri: "fitri@gmail.com",
        eka: "eka@gmail.com",
        ade: "ade@gmail.com",
        handarti: "handarti@gmail.com",
        adminpaud: "adminpaud@gmail.com",
        kepsek06: "kepsek06@gmail.com",
        "bu.rina": "rina.pratiwi@paudgembira.sch.id",
        "bu.sari": "sari.wulandari@paudgembira.sch.id",
        operator: "operator@paudgembira.sch.id",
      };

      const GURU_DEMO_USERS = new Set([
        "marsuli",
        "marsuli@gmail.com",
        "fitri",
        "fitri@gmail.com",
        "eka",
        "eka@gmail.com",
        "ade",
        "ade@gmail.com",
        "handarti",
        "handarti@gmail.com",
        "bu.rina",
        "rina.pratiwi@paudgembira.sch.id",
      ]);

      const KEPALA_DEMO_USERS = new Set([
        "kepsek06",
        "kepsek06@gmail.com",
        "bu.sari",
        "sari.wulandari@paudgembira.sch.id",
      ]);

      const OPERATOR_DEMO_USERS = new Set([
        "adminpaud",
        "adminpaud@gmail.com",
        "operator",
        "operator@paudgembira.sch.id",
      ]);

      if (isSupabaseConfigured()) {
        const supabase = createClient();
        if (supabase) {
          const email = trimmedUser.includes("@")
            ? lowerUser
            : USERNAME_EMAIL_MAP[lowerUser] ?? `${lowerUser}@gmail.com`;

          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password: trimmedPass,
          });

          if (!error && data.user) {
            const { data: profile } = await supabase
              .from("pengguna")
              .select("id_pengguna, status_aktif, peran, email")
              .eq("auth_user_id", data.user.id)
              .maybeSingle();

            if (profile && profile.status_aktif === false) {
              await supabase.auth.signOut();
              setAlertState({
                type: "disabled",
                title: "Akun sedang dinonaktifkan",
                description:
                  "Akun ini belum bisa dipakai. Hubungi Operator PAUD untuk mengaktifkannya kembali.",
              });
              return;
            }

            let namaGuru: string | undefined;
            if (profile?.id_pengguna) {
              const { data: guruRow } = await supabase
                .from("guru")
                .select("nama_guru")
                .eq("id_pengguna", profile.id_pengguna)
                .maybeSingle();
              if (guruRow?.nama_guru) {
                namaGuru = guruRow.nama_guru;
              }
            }

            const resolvedRole: UserRole =
              (profile?.peran as UserRole | undefined) ??
              (KEPALA_DEMO_USERS.has(email)
                ? "kepala_paud"
                : OPERATOR_DEMO_USERS.has(email)
                  ? "operator"
                  : "guru");

            saveActiveUserProfile(
              buildProfileFromEmail(
                profile?.email ?? data.user.email ?? email,
                resolvedRole,
                "supabase",
                namaGuru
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
          }

          if (error?.message?.toLowerCase().includes("email not confirmed")) {
            setAlertState({
              type: "mismatch",
              title: "Email akun belum dikonfirmasi",
              description:
                "Buka Supabase → Authentication → Users, lalu pastikan email sudah terkonfirmasi (Auto Confirm User).",
            });
            return;
          }

          // Jika bukan akun test/demo bawaan, langsung tampilkan error dari Supabase Auth
          const isDemoAccount =
            trimmedPass === "paud1234" &&
            (GURU_DEMO_USERS.has(lowerUser) ||
              KEPALA_DEMO_USERS.has(lowerUser) ||
              OPERATOR_DEMO_USERS.has(lowerUser));

          if (!isDemoAccount && lowerUser !== "bu.nonaktif") {
            setAlertState({
              type: "mismatch",
              title: "Nama pengguna atau kata sandi belum cocok",
              description: "Coba periksa lagi, ya. Huruf besar dan kecil dibedakan.",
            });
            setPasswordError("Kata sandi tidak cocok dengan nama pengguna");
            return;
          }
        }
      }

      // Mode demo lokal (1 link masuk -> otomatis arahkan sesuai peran)
      await new Promise((r) => setTimeout(r, 350));

      if (lowerUser === "bu.nonaktif") {
        setAlertState({
          type: "disabled",
          title: "Akun sedang dinonaktifkan",
          description:
            "Akun ini belum bisa dipakai. Hubungi Operator PAUD untuk mengaktifkannya kembali.",
        });
        return;
      }

      if (trimmedPass === "paud1234") {
        const resolvedEmail = trimmedUser.includes("@")
          ? lowerUser
          : USERNAME_EMAIL_MAP[lowerUser] ?? `${lowerUser}@gmail.com`;

        if (GURU_DEMO_USERS.has(lowerUser)) {
          saveActiveUserProfile(
            buildProfileFromEmail(resolvedEmail, "guru", "demo")
          );
          router.push("/beranda");
          return;
        }
        if (KEPALA_DEMO_USERS.has(lowerUser)) {
          saveActiveUserProfile(
            buildProfileFromEmail(resolvedEmail, "kepala_paud", "demo")
          );
          router.push("/kepala");
          return;
        }
        if (OPERATOR_DEMO_USERS.has(lowerUser)) {
          saveActiveUserProfile(
            buildProfileFromEmail(resolvedEmail, "operator", "demo")
          );
          router.push("/operator");
          return;
        }
      }

      setAlertState({
        type: "mismatch",
        title: "Nama pengguna atau kata sandi belum cocok",
        description: "Coba periksa lagi, ya. Huruf besar dan kecil dibedakan.",
      });
      setPasswordError("Kata sandi tidak cocok dengan nama pengguna");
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
    <MobileShell>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 flex flex-col justify-between"
      >
        <div className="flex flex-col gap-[20px] px-[20px] pt-[36px] pb-[20px]">
          {/* Header Brand PAUD Gembira */}
          <div className="flex items-center gap-[12px]">
            <div className="size-[48px] rounded-[14px] bg-[#4E61F6] flex items-center justify-center shrink-0">
              <img src="/icons/book.svg" alt="Logo PAUD Gembira" width={26} height={26} />
            </div>
            <div className="flex flex-col">
              <span className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
                PAUD Gembira
              </span>
              <span className="text-[14px] leading-[20px] text-[#646464]">RW 06</span>
            </div>
          </div>

          {/* Salam Pembuka */}
          <div className="flex flex-col gap-[6px] pt-[16px]">
            <h1 className="text-[28px] font-bold leading-[36px] text-[#0E0E0E]">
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

          {/* Input Nama Pengguna */}
          <Input
            label="Nama pengguna"
            name="username"
            autoComplete="username"
            placeholder="Masukkan nama pengguna"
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
              className="text-[16px] font-semibold leading-[20px] text-[#4E61F6] hover:underline"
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
        <div className="px-[20px] pb-[28px] pt-[12px]">
          {isDisabledState ? (
            <p className="text-[12px] leading-[16px] text-[#6B7085] text-center">
              Butuh bantuan? Hubungi Operator PAUD di{" "}
              <a href="tel:081234567890" className="font-medium text-[#4E61F6]">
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
    </MobileShell>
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
