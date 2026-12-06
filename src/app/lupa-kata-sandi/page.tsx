"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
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
      <div className="min-h-dvh w-full bg-background sm:bg-[#ECEEF4] flex items-stretch sm:items-center justify-center sm:p-6">
        <Card className="w-full sm:max-w-[460px] bg-background sm:bg-card rounded-none sm:rounded-[24px] border-0 sm:border sm:border-border sm:shadow-[0_12px_40px_rgba(14,16,32,0.06)] items-center justify-center px-6 py-12">
          <div className="flex flex-col items-center gap-3 w-full">
            <div className="size-20 rounded-full bg-[#E7F6EE] flex items-center justify-center shrink-0">
              <img src="/icons/check-circle.svg" alt="" width={32} height={32} />
            </div>

            <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235] text-center max-w-[300px]">
              Cek email masuk
            </h1>

            <p className="text-[14px] leading-[20px] text-muted-foreground text-center max-w-[300px]">
              Tautan atur ulang sudah dikirim ke {sentToEmail}. Tautan berlaku selama 30
              menit.
            </p>

            <div className="flex flex-col gap-3 w-full pt-2">
              <Button asChild fullWidth>
                <a href="mailto:">Buka Aplikasi Email</a>
              </Button>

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

              <Button asChild variant="ghost" fullWidth>
                <Link href="/masuk">Kembali ke Halaman Masuk</Link>
              </Button>
            </div>

            <p className="text-[12px] leading-[16px] text-muted-foreground text-center max-w-[300px] pt-1">
              Email belum masuk? Coba cek folder Spam atau Promosi.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  // Layar 1.5 Lupa kata sandi & 1.7 Email belum terdaftar
  return (
    <div className="min-h-dvh w-full bg-background sm:bg-[#ECEEF4] flex items-stretch sm:items-center justify-center sm:p-6">
      <Card className="w-full sm:max-w-[460px] bg-background sm:bg-card rounded-none sm:rounded-[24px] border-0 sm:border sm:border-border p-0 gap-0 sm:shadow-[0_12px_40px_rgba(14,16,32,0.06)] overflow-hidden">
        {/* Header */}
        <header className="flex items-center gap-3 px-5 py-4">
          <Link
            href="/masuk"
            aria-label="Kembali ke halaman masuk"
            className="size-6 flex items-center justify-center shrink-0"
          >
            <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
          </Link>
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
            Lupa Kata Sandi
          </h1>
        </header>

        <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col justify-between">
          <div className="flex flex-col gap-5 px-5 pt-3 pb-6">
            <div className="size-16 rounded-full bg-secondary flex items-center justify-center shrink-0">
              <img src="/icons/lock-primary.svg" alt="" width={28} height={28} />
            </div>

            <h2 className="text-[22px] font-bold leading-[30px] text-[#1E2235]">
              Atur ulang kata sandi
            </h2>

            <p className="text-[14px] leading-[20px] text-muted-foreground">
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
          <footer className="bg-card border-t border-border px-5 pt-4 pb-7 flex flex-col gap-3">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Mengirim..." : "Kirim Tautan"}
            </Button>

            <Button asChild variant="ghost" fullWidth>
              <Link href="/masuk">Kembali ke Halaman Masuk</Link>
            </Button>
          </footer>
        </form>
      </Card>
    </div>
  );
}
