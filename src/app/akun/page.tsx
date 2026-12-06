"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Users, Smartphone } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PwaInstallSheet } from "@/components/pwa/PwaInstallSheet";
import { offlineDb } from "@/lib/offline/db";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  clearActiveUserProfile,
  loadActiveUserProfile,
  refreshActiveUserProfileFromSupabase,
  type ActiveUserProfile,
} from "@/lib/auth/sessionProfile";

function AkunContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [userProfile, setUserProfile] = useState<ActiveUserProfile>(() =>
    loadActiveUserProfile("guru")
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showInstallSheet, setShowInstallSheet] = useState(false);
  const [showPasswordToast, setShowPasswordToast] = useState(
    () => searchParams.get("sandi") === "berhasil"
  );

  useEffect(() => {
    refreshActiveUserProfileFromSupabase()
      .then((fresh) => {
        if (fresh) setUserProfile(fresh);
      })
      .catch(() => {});

    offlineDb.syncQueue
      .where("status")
      .equals("pending")
      .count()
      .then((c) => setPendingCount(c))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    clearActiveUserProfile();
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase?.auth.signOut();
    }
    router.push("/masuk");
  };

  return (
    <MobileShell>
      {/* Header 6.3 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <Link
          href="/beranda"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Profil &amp; Pengaturan
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-1 pb-7 flex flex-col gap-3">
        {/* Kartu Akun Guru */}
        <Card className="rounded-[16px] p-4 flex-row items-center gap-3.5">
          <Avatar className="size-12 shrink-0">
            <AvatarFallback className="bg-primary text-primary-foreground text-[18px] font-semibold">
              {userProfile.inisial}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-[16px] font-semibold leading-[24px] text-foreground truncate">
              {userProfile.nama}
            </p>
            <p className="text-[12px] leading-[16px] text-muted-foreground">
              {userProfile.roleLabel}
            </p>
            <p className="text-[12px] leading-[16px] text-muted-foreground truncate">
              {userProfile.kelas}
            </p>
          </div>
        </Card>

        {/* Menu Pengaturan */}
        <Card className="p-0 gap-0 rounded-[14px] hover:border-primary/50 transition-colors">
          <Link href="/anak" className="p-3.5 flex items-center gap-3">
            <div className="size-10 rounded-[12px] bg-secondary flex items-center justify-center shrink-0 text-primary">
              <Users className="size-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-[#1E2235]">
                Data anak ({userProfile.kelas})
              </p>
              <p className="text-[12px] text-muted-foreground">
                Daftar siswa, profil &amp; riwayat catatan
              </p>
            </div>
            <ChevronRight className="size-4.5 text-[#9EA2AE] shrink-0" />
          </Link>
        </Card>

        <Card className="p-0 gap-0 rounded-[14px] hover:border-primary/50 transition-colors">
          <Link href="/akun/ubah-sandi" className="p-3.5 flex items-center gap-3">
            <div className="size-10 rounded-[12px] bg-secondary flex items-center justify-center shrink-0">
              <img src="/icons/lock-primary.svg" alt="" width={20} height={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-[#1E2235]">
                Ubah kata sandi
              </p>
              <p className="text-[12px] text-muted-foreground">
                Terakhir diubah 3 bulan lalu
              </p>
            </div>
            <ChevronRight className="size-4.5 text-[#9EA2AE] shrink-0" />
          </Link>
        </Card>

        <Card className="p-0 gap-0 rounded-[14px] hover:border-primary/50 transition-colors">
          <Link href="/notifikasi" className="p-3.5 flex items-center gap-3">
            <div className="size-10 rounded-[12px] bg-secondary flex items-center justify-center shrink-0">
              <img src="/icons/bell.svg" alt="" width={20} height={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-[#1E2235]">Notifikasi</p>
              <p className="text-[12px] text-muted-foreground">Aktif</p>
            </div>
            <ChevronRight className="size-4.5 text-[#9EA2AE] shrink-0" />
          </Link>
        </Card>

        <Card className="p-0 gap-0 rounded-[14px] hover:border-primary/50 transition-colors">
          <Link href="/akun/offline" className="p-3.5 flex items-center gap-3">
            <div className="size-10 rounded-[12px] bg-secondary flex items-center justify-center shrink-0">
              <img src="/icons/cloud-upload.svg" alt="" width={20} height={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-[#1E2235]">
                Mode offline &amp; sinkronisasi
              </p>
              <p className="text-[12px] text-muted-foreground">
                {pendingCount > 0
                  ? `${pendingCount} catatan menunggu dikirim`
                  : "Tersinkron · 10.24"}
              </p>
            </div>
            <ChevronRight className="size-4.5 text-[#9EA2AE] shrink-0" />
          </Link>
        </Card>

        <Card className="p-0 gap-0 rounded-[14px] hover:border-primary/50 transition-colors">
          <button
            type="button"
            onClick={() => setShowInstallSheet(true)}
            className="w-full p-3.5 flex items-center gap-3 text-left cursor-pointer"
          >
            <div className="size-10 rounded-[12px] bg-secondary flex items-center justify-center shrink-0 text-primary">
              <Smartphone className="size-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-[#1E2235]">
                Pasang aplikasi (PWA)
              </p>
              <p className="text-[12px] text-muted-foreground">
                Tambahkan PAUD Gembira ke layar utama HP
              </p>
            </div>
            <ChevronRight className="size-4.5 text-[#9EA2AE] shrink-0" />
          </button>
        </Card>

        <Card className="rounded-[14px] p-3.5 flex-row items-center gap-3">
          <div className="size-10 rounded-[12px] bg-secondary flex items-center justify-center shrink-0">
            <img
              src="/icons/book.svg"
              alt=""
              width={20}
              height={20}
              style={{
                filter:
                  "brightness(0) saturate(100%) invert(32%) sepia(93%) saturate(2697%) hue-rotate(227deg) brightness(98%) contrast(97%)",
              }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Tentang aplikasi
            </p>
            <p className="text-[12px] text-muted-foreground">Versi 1.0.0</p>
          </div>
        </Card>
      </div>

      {/* Fixed Footer Tombol Keluar dari Akun */}
      <footer className="bg-card border-t border-border px-5 pt-3.5 pb-6">
        <Button
          type="button"
          variant="outline"
          fullWidth
          onClick={() => setShowLogoutModal(true)}
          className="h-11 border-destructive text-destructive hover:bg-[#FDECEC] hover:border-destructive"
        >
          Keluar dari Akun
        </Button>
      </footer>

      {/* Layar 6.6 Snackbar Kata sandi berhasil diubah */}
      {showPasswordToast ? (
        <div className="mx-5 mb-4 rounded-[12px] bg-[#1E2235] px-4 py-3 flex items-center justify-between gap-2.5 text-white">
          <p className="text-[13px] leading-[18px]">
            Kata sandi berhasil diubah. Pakai kata sandi baru saat masuk berikutnya.
          </p>
          <button
            type="button"
            onClick={() => setShowPasswordToast(false)}
            className="text-[12px] font-semibold text-[#8E9BFF] shrink-0 cursor-pointer"
          >
            Oke
          </button>
        </div>
      ) : null}

      {/* Dialog Konfirmasi Keluar berbasis shadcn/ui */}
      <Dialog open={showLogoutModal} onOpenChange={setShowLogoutModal}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>
              {pendingCount > 0
                ? `Masih ada ${pendingCount} catatan belum terkirim`
                : "Keluar dari akun?"}
            </DialogTitle>
            <DialogDescription>
              {pendingCount > 0
                ? "Sebaiknya sinkronkan dulu saat internet tersambung agar catatan offline tidak tertunda."
                : "Anda perlu memasukkan nama pengguna dan kata sandi lagi saat membuka aplikasi."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2.5 sm:flex-col">
            <Button
              type="button"
              variant="destructive"
              fullWidth
              onClick={handleLogout}
            >
              Ya, Keluar
            </Button>
            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={() => setShowLogoutModal(false)}
            >
              Batal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PwaInstallSheet
        open={showInstallSheet}
        onClose={() => setShowInstallSheet(false)}
      />
    </MobileShell>
  );
}

export default function AkunPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat profil...
          </div>
        </MobileShell>
      }
    >
      <AkunContent />
    </Suspense>
  );
}
