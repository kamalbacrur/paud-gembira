"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createClient,
  createIsolatedAuthClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

export default function UbahSandiPage() {
  const router = useRouter();
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [oldError, setOldError] = useState("");
  const [confirmError, setConfirmError] = useState("");

  const hasMin8 = newPass.length >= 8;
  const hasLetterAndNumber = /[A-Za-z]/.test(newPass) && /\d/.test(newPass);
  const isDifferent = newPass.length > 0 && newPass !== oldPass;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOldError("");
    setConfirmError("");

    let hasErr = false;
    if (!oldPass.trim()) {
      setOldError("Kata sandi lama belum diisi");
      hasErr = true;
    }
    if (!hasMin8 || !hasLetterAndNumber || !isDifferent) {
      setConfirmError("Kata sandi baru belum memenuhi syarat keamanan di bawah.");
      hasErr = true;
    } else if (newPass !== confirmPass) {
      setConfirmError("Ulangi kata sandi baru belum cocok.");
      hasErr = true;
    }

    if (hasErr) return;

    setIsSaving(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const isolated = createIsolatedAuthClient();
        if (supabase) {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (!user?.email) {
            setOldError("Sesi login tidak ditemukan. Silakan masuk ulang terlebih dahulu.");
            return;
          }

          // Wajib verifikasi kata sandi lama di server sebelum mengizinkan penggantian sandi
          if (isolated) {
            const { error: verifyErr } = await isolated.auth.signInWithPassword({
              email: user.email,
              password: oldPass,
            });
            if (verifyErr) {
              setOldError("Kata sandi lama tidak sesuai dengan akun Anda.");
              return;
            }
          }

          const { error } = await supabase.auth.updateUser({ password: newPass });
          if (error) {
            setConfirmError(error.message);
            return;
          }
        }
      }
      router.push("/akun?sandi=berhasil");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MobileShell>
      {/* Header 6.4 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <Link
          href="/akun"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Ubah Kata Sandi
        </h1>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[20px] flex flex-col gap-[16px]">
          <Input
            label="Kata sandi lama"
            type="password"
            placeholder="Masukkan kata sandi lama"
            value={oldPass}
            onChange={(e) => {
              setOldPass(e.target.value);
              if (oldError) setOldError("");
            }}
            error={oldError}
          />

          <Input
            label="Kata sandi baru"
            type="password"
            placeholder="Minimal 8 karakter"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
          />

          <Input
            label="Ulangi kata sandi baru"
            type="password"
            placeholder="Ketik ulang kata sandi baru"
            value={confirmPass}
            onChange={(e) => {
              setConfirmPass(e.target.value);
              if (confirmError) setConfirmError("");
            }}
            error={confirmError}
          />

          {/* Syarat Kata Sandi Aman (6.4 & 6.5) */}
          <Card className="rounded-[12px] p-3.5 gap-2">
            <p className="text-[12px] font-semibold text-muted-foreground">
              Kata sandi yang aman
            </p>
            {[
              { ok: hasMin8, text: "Minimal 8 karakter" },
              { ok: hasLetterAndNumber, text: "Ada huruf dan angka" },
              { ok: isDifferent, text: "Berbeda dari kata sandi lama" },
            ].map((rule) => (
              <div key={rule.text} className="flex items-center gap-2">
                <span
                  className={`size-4 rounded-full flex items-center justify-center ${
                    rule.ok
                      ? "bg-[#43B75D] text-white"
                      : "bg-border text-[#9EA2AE]"
                  }`}
                >
                  <Check className="size-[11px] stroke-[3]" />
                </span>
                <span
                  className={`text-[13px] ${
                    rule.ok ? "text-[#1E2235] font-medium" : "text-muted-foreground"
                  }`}
                >
                  {rule.text}
                </span>
              </div>
            ))}
          </Card>
        </div>

        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Menyimpan..." : "Simpan Kata Sandi"}
          </Button>
        </footer>
      </form>
    </MobileShell>
  );
}
