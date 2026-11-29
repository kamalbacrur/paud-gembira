"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function LupaKataSandiPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(45);

  useEffect(() => {
    if (!sentToEmail || countdown <= 0) return;

    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [sentToEmail, countdown]);

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const secs = (seconds % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  };

  const sendResetLink = async (targetEmail: string) => {
    setIsLoading(true);
    setEmailError("");

    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
            redirectTo: `${window.location.origin}/masuk`,
          });

          if (error) {
            setEmailError(
              "Email ini belum terdaftar. Periksa penulisannya atau hubungi Operator PAUD."
            );
            return;
          }

          setSentToEmail(targetEmail);
          setCountdown(45);
          return;
        }
      }

      setEmailError(
        "Koneksi Supabase belum tersedia. Muat ulang halaman lalu coba lagi."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();

    if (!trimmed) {
      setEmailError("Email belum diisi");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Format email belum sesuai. Contoh: marsuli@gmail.com");
      return;
    }

    await sendResetLink(trimmed);
  };

  // Layar 1.6 Tautan atur ulang terkirim
  if (sentToEmail) {
    return (
      <div className="min-h-dvh w-full bg-[#F7F8FA] sm:bg-[#ECEEF4] flex items-stretch sm:items-center justify-center sm:p-[24px]">
        <div className="w-full sm:max-w-[460px] bg-[#F7F8FA] sm:bg-white sm:rounded-[24px] sm:border sm:border-[#E6E8EE] sm:shadow-[0_12px_40px_rgba(14,16,32,0.06)] flex flex-col items-center justify-center px-[24px] py-[48px]">
          <div className="flex flex-col items-center gap-[12px] w-full">
            <div className="size-[80px] rounded-full bg-[#E7F6EE] flex items-center justify-center shrink-0">
              <img src="/icons/check-circle.svg" alt="" width={32} height={32} />
            </div>

            <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235] text-center max-w-[300px]">
              Cek email masuk
            </h1>

            <p className="text-[14px] leading-[20px] text-[#6B7085] text-center max-w-[300px]">
              Tautan atur ulang sudah dikirim ke {sentToEmail}. Tautan berlaku selama 30
              menit.
            </p>

            <div className="flex flex-col gap-[12px] w-full pt-[8px]">
              <a
                href="mailto:"
                className="inline-flex items-center justify-center h-[48px] w-full rounded-[12px] bg-[#4E61F6] px-[20px] py-[14px] text-[16px] font-semibold leading-[20px] text-white hover:bg-[#3D50E0] transition-colors"
              >
                Buka Aplikasi Email
              </a>

              <Button
                type="button"
                variant="outline"
                disabled={countdown > 0 || isLoading}
                onClick={() => sendResetLink(sentToEmail)}
              >
                {countdown > 0
                  ? `Kirim Ulang dalam ${formatCountdown(countdown)}`
                  : "Kirim Ulang Tautan"}
              </Button>

              <Link
                href="/masuk"
                className="inline-flex items-center justify-center h-[40px] w-full rounded-[12px] px-[16px] py-[12px] text-[14px] font-semibold leading-[16px] text-[#4E61F6] hover:bg-[#EEF0FE]/60 transition-colors"
              >
                Kembali ke Halaman Masuk
              </Link>
            </div>

            <p className="text-[12px] leading-[16px] text-[#6B7085] text-center max-w-[300px] pt-[4px]">
              Email belum masuk? Coba cek folder Spam atau Promosi.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Layar 1.5 Lupa kata sandi & 1.7 Email belum terdaftar
  return (
    <div className="min-h-dvh w-full bg-[#F7F8FA] sm:bg-[#ECEEF4] flex items-stretch sm:items-center justify-center sm:p-[24px]">
      <div className="w-full sm:max-w-[460px] bg-[#F7F8FA] sm:bg-white sm:rounded-[24px] sm:border sm:border-[#E6E8EE] sm:shadow-[0_12px_40px_rgba(14,16,32,0.06)] flex flex-col overflow-hidden">
        {/* Header */}
        <header className="flex items-center gap-[12px] px-[20px] py-[16px]">
          <Link
            href="/masuk"
            aria-label="Kembali ke halaman masuk"
            className="size-[24px] flex items-center justify-center shrink-0"
          >
            <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
          </Link>
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
            Lupa Kata Sandi
          </h1>
        </header>

        <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col justify-between">
          <div className="flex flex-col gap-[20px] px-[20px] pt-[12px] pb-[24px]">
            <div className="size-[64px] rounded-full bg-[#EEF0FE] flex items-center justify-center shrink-0">
              <img src="/icons/lock-primary.svg" alt="" width={28} height={28} />
            </div>

            <h2 className="text-[22px] font-bold leading-[30px] text-[#1E2235]">
              Atur ulang kata sandi
            </h2>

            <p className="text-[14px] leading-[20px] text-[#6B7085]">
              Masukkan email akun yang terdaftar. Tautan untuk membuat kata sandi baru akan
              dikirim ke email tersebut.
            </p>

            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="marsuli@gmail.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError("");
              }}
              error={emailError}
            />
          </div>

          {/* Sticky White Footer */}
          <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px] flex flex-col gap-[12px]">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Mengirim..." : "Kirim Tautan"}
            </Button>

            <Link
              href="/masuk"
              className="inline-flex items-center justify-center h-[40px] w-full rounded-[12px] px-[16px] py-[12px] text-[14px] font-semibold leading-[16px] text-[#4E61F6] hover:bg-[#EEF0FE]/60 transition-colors"
            >
              Kembali ke Halaman Masuk
            </Link>
          </footer>
        </form>
      </div>
    </div>
  );
}
