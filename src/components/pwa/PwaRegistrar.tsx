"use client";

import { useEffect } from "react";
import { flushOfflineSyncQueue } from "@/lib/supabase/syncService";

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Abaikan jika browser memblokir service worker di mode private
      });
    }

    // Otomatis kirim catatan offline ke Supabase begitu internet tersambung kembali
    const handleOnline = () => {
      flushOfflineSyncQueue().catch(() => {});
    };

    window.addEventListener("online", handleOnline);
    if (navigator.onLine) {
      flushOfflineSyncQueue().catch(() => {});
    }

    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return null;
}
