"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaInstallSheetProps {
  open: boolean;
  onClose: () => void;
}

export function PwaInstallSheet({ open, onClose }: PwaInstallSheetProps) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installInfo, setInstallInfo] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!open) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        onClose();
      }
      setDeferredPrompt(null);
      return;
    }

    setInstallInfo(
      "Buka menu browser (⋮ atau ikon Bagikan di Safari), lalu pilih 'Tambahkan ke Layar Utama'."
    );
  };

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col justify-end bg-[rgba(14,16,32,0.45)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
    >
      <div className="w-full rounded-t-[24px] bg-white px-[20px] pt-[12px] pb-[28px] flex flex-col gap-[16px]">
        <div className="flex justify-center w-full">
          <div className="h-[4px] w-[40px] rounded-[2px] bg-[#E6E8EE]" />
        </div>

        <div className="size-[56px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
          <img src="/icons/home.svg" alt="" width={28} height={28} />
        </div>

        <h2
          id="pwa-install-title"
          className="text-[18px] font-semibold leading-[26px] text-[#1E2235]"
        >
          Pasang PAUD Gembira di layar utama
        </h2>

        <p className="text-[14px] leading-[20px] text-[#6B7085]">
          Aplikasi terbuka lebih cepat tanpa lewat browser, dan tetap bisa dipakai
          mencatat saat sinyal lemah.
        </p>

        <ul className="flex flex-col gap-[10px]">
          {[
            "Hemat kuota, hanya 2 MB",
            "Catatan tersimpan saat offline",
            "Notifikasi saat rapor ditinjau",
          ].map((item) => (
            <li key={item} className="flex items-center gap-[8px]">
              <img
                src="/icons/check-small.svg"
                alt=""
                width={18}
                height={18}
                className="shrink-0"
              />
              <span className="text-[14px] leading-[20px] text-[#1E2235]">
                {item}
              </span>
            </li>
          ))}
        </ul>

        {installInfo ? (
          <p className="rounded-[12px] bg-[#EEF0FE] px-[12px] py-[10px] text-[13px] leading-[18px] text-[#1E2235]">
            {installInfo}
          </p>
        ) : null}

        <div className="flex flex-col gap-[12px] pt-[4px]">
          <Button type="button" variant="primary" onClick={handleInstall}>
            Pasang Aplikasi
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Nanti Saja
          </Button>
        </div>
      </div>
    </div>
  );
}
