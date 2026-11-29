"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Users, Smartphone } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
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

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[28px] flex flex-col gap-[12px]">
        {/* Kartu Akun Guru */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex items-center gap-[14px]">
          <div className="size-[48px] rounded-full bg-[#4E61F6] text-white text-[18px] font-semibold flex items-center justify-center shrink-0">
            {userProfile.inisial}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E] truncate">
              {userProfile.nama}
            </p>
            <p className="text-[12px] leading-[16px] text-[#6B7085]">
              {userProfile.roleLabel}
            </p>
            <p className="text-[12px] leading-[16px] text-[#6B7085] truncate">
              {userProfile.email}
            </p>
          </div>
        </section>

        {/* Menu Pengaturan */}
        <Link
          href="/anak"
          className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px] hover:border-[#4E61F6]/50"
        >
          <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0 text-[#4E61F6]">
            <Users className="size-[20px]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Data anak ({userProfile.kelas})
            </p>
            <p className="text-[12px] text-[#6B7085]">
              Daftar siswa, profil &amp; riwayat catatan
            </p>
          </div>
          <img src="/icons/nav-arrow-right.svg" alt="" width={18} height={18} />
        </Link>

        <Link
          href="/akun/ubah-sandi"
          className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px] hover:border-[#4E61F6]/50"
        >
          <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
            <img src="/icons/lock-primary.svg" alt="" width={20} height={20} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Ubah kata sandi
            </p>
            <p className="text-[12px] text-[#6B7085]">
              Terakhir diubah 3 bulan lalu
            </p>
          </div>
          <img src="/icons/nav-arrow-right.svg" alt="" width={18} height={18} />
        </Link>

        <Link
          href="/notifikasi"
          className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px] hover:border-[#4E61F6]/50"
        >
          <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
            <img src="/icons/bell.svg" alt="" width={20} height={20} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[#1E2235]">Notifikasi</p>
            <p className="text-[12px] text-[#6B7085]">Aktif</p>
          </div>
          <img src="/icons/nav-arrow-right.svg" alt="" width={18} height={18} />
        </Link>

        <Link
          href="/akun/offline"
          className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px] hover:border-[#4E61F6]/50"
        >
          <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
            <img src="/icons/cloud-upload.svg" alt="" width={20} height={20} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Mode offline &amp; sinkronisasi
            </p>
            <p className="text-[12px] text-[#6B7085]">
              {pendingCount > 0
                ? `${pendingCount} catatan menunggu dikirim`
                : "Tersinkron · 10.24"}
            </p>
          </div>
          <img src="/icons/nav-arrow-right.svg" alt="" width={18} height={18} />
        </Link>

        <button
          type="button"
          onClick={() => setShowInstallSheet(true)}
          className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px] hover:border-[#4E61F6]/50 text-left cursor-pointer"
        >
          <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0 text-[#4E61F6]">
            <Smartphone className="size-[20px]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Pasang aplikasi (PWA)
            </p>
            <p className="text-[12px] text-[#6B7085]">
              Tambahkan PAUD Gembira ke layar utama HP
            </p>
          </div>
          <img src="/icons/nav-arrow-right.svg" alt="" width={18} height={18} />
        </button>

        <div className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px]">
          <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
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
            <p className="text-[12px] text-[#6B7085]">Versi 1.0.0</p>
          </div>
        </div>

        {/* Tombol Keluar dari Akun */}
        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          className="mt-[6px] h-[44px] w-full rounded-[12px] border-[1.5px] border-[#EE443F] text-[14px] font-semibold text-[#EE443F] hover:bg-[#FDECEC] transition-colors cursor-pointer"
        >
          Keluar dari Akun
        </button>
      </div>

      {/* Layar 6.6 Snackbar Kata sandi berhasil diubah */}
      {showPasswordToast ? (
        <div className="mx-[20px] mb-[16px] rounded-[12px] bg-[#1E2235] px-[16px] py-[12px] flex items-center justify-between gap-[10px] text-white">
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

      {/* Layar 6.7 (Konfirmasi keluar) & 6.8 (Keluar saat ada catatan belum terkirim) */}
      {showLogoutModal ? (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center px-[20px] bg-[rgba(14,16,32,0.45)]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full rounded-[20px] bg-white p-[20px] flex flex-col gap-[12px]">
            <h3 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
              {pendingCount > 0
                ? `Masih ada ${pendingCount} catatan belum terkirim`
                : "Keluar dari akun?"}
            </h3>
            <p className="text-[14px] leading-[20px] text-[#6B7085]">
              {pendingCount > 0
                ? "Sebaiknya sinkronkan dulu saat internet tersambung agar catatan offline tidak tertunda."
                : "Anda perlu memasukkan nama pengguna dan kata sandi lagi saat membuka aplikasi."}
            </p>
            <div className="flex flex-col gap-[10px] pt-[4px]">
              <button
                type="button"
                onClick={handleLogout}
                className="h-[44px] w-full rounded-[12px] bg-[#EE443F] text-white text-[15px] font-semibold hover:bg-[#D63631] cursor-pointer"
              >
                Ya, Keluar
              </button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLogoutModal(false)}
              >
                Batal
              </Button>
            </div>
          </div>
        </div>
      ) : null}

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
