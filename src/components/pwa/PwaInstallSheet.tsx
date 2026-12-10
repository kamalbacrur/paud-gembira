"use client";

import { useEffect, useState } from "react";
import { Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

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
    <Sheet open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <SheetContent
        side="bottom"
        className="px-5 pt-3 pb-7 gap-4"
        showCloseButton={false}
      >
        <div className="flex justify-center w-full">
          <div className="h-1 w-10 rounded-full bg-border" />
        </div>

        <img
          src="/images/logo-bkb-paud-gembira.png"
          alt="Logo BKB PAUD Gembira RW 06"
          width={56}
          height={56}
          className="size-14 object-contain shrink-0"
        />

        <SheetHeader className="gap-1.5 text-left">
          <SheetTitle className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
            Pasang PAUD Gembira di layar utama
          </SheetTitle>
          <SheetDescription className="text-[14px] leading-[20px] text-[#6B7085]">
            Aplikasi terbuka lebih cepat tanpa lewat browser, dan tetap bisa dipakai
            mencatat saat sinyal lemah.
          </SheetDescription>
        </SheetHeader>

        <ul className="flex flex-col gap-2.5">
          {[
            "Hemat kuota, hanya 2 MB",
            "Catatan tersimpan saat offline",
            "Notifikasi saat rapor ditinjau",
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span className="size-5 rounded-full bg-secondary text-primary flex items-center justify-center shrink-0">
                <Check className="size-3.5 stroke-[2.5]" />
              </span>
              <span className="text-[14px] leading-[20px] text-[#1E2235]">
                {item}
              </span>
            </li>
          ))}
        </ul>

        {installInfo ? (
          <Alert variant="info" className="py-2.5 px-3">
            <Info className="size-4" />
            <AlertDescription className="text-[13px] leading-[18px]">
              {installInfo}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col gap-3 pt-1">
          <Button type="button" variant="primary" onClick={handleInstall}>
            Pasang Aplikasi
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Nanti Saja
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
