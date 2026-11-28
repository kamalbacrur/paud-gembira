"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { loadAnakList } from "@/lib/data/guruStore";
import { offlineDb, type OfflineSyncItem } from "@/lib/offline/db";
import {
  flushOfflineSyncQueue,
  getSyncConnectionStatus,
} from "@/lib/supabase/syncService";

export default function ModeOfflinePage() {
  const [pendingItems, setPendingItems] = useState<OfflineSyncItem[]>([]);
  const [lastSync, setLastSync] = useState("Hari ini, 10.24");
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [offlineCacheEnabled, setOfflineCacheEnabled] = useState(true);
  const [connectionMode, setConnectionMode] = useState<"supabase" | "demo">("demo");

  useEffect(() => {
    offlineDb.syncQueue
      .where("status")
      .anyOf("pending", "failed")
      .toArray()
      .then((list) => setPendingItems(list))
      .catch(() => {});

    getSyncConnectionStatus()
      .then((res) => setConnectionMode(res.mode))
      .catch(() => {});
  }, []);

  const handleSyncNow = async () => {
    setSyncError(false);
    setSyncSuccess(null);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncError(true);
      return;
    }

    setIsSyncing(true);
    try {
      const result = await flushOfflineSyncQueue();
      setConnectionMode(result.mode);

      const remaining = await offlineDb.syncQueue
        .where("status")
        .anyOf("pending", "failed")
        .toArray();
      setPendingItems(remaining);

      if (result.failedCount > 0) {
        setSyncError(true);
      } else if (result.syncedCount > 0) {
        setSyncSuccess(
          result.mode === "supabase"
            ? `${result.syncedCount} catatan berhasil dikirim ke Supabase.`
            : `${result.syncedCount} catatan berhasil disinkronkan (Mode Demo Lokal).`
        );
      } else {
        setSyncSuccess(
          result.mode === "supabase"
            ? "Semua data sudah tersinkron dengan Supabase."
            : "Semua data sudah tersinkron (Mode Demo Lokal)."
        );
      }

      const now = new Date();
      setLastSync(
        `Hari ini, ${now.getHours().toString().padStart(2, "0")}.${now
          .getMinutes()
          .toString()
          .padStart(2, "0")}`
      );
    } catch {
      setSyncError(true);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <MobileShell>
      {/* Header 6.9 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <Link
          href="/akun"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Mode Offline &amp; Sinkronisasi
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[6px] pb-[24px] flex flex-col gap-[16px]">
        {/* Layar 6.10 Sinkronisasi gagal */}
        {syncError ? (
          <Alert
            title="Sinkronisasi belum berhasil"
            description="Koneksi internet sedang terputus. Data tetap aman tersimpan di perangkat."
          />
        ) : null}

        {/* Layar 6.11 Tersambung lagi, catatan terkirim */}
        {syncSuccess ? (
          <div className="rounded-[12px] border-[1.5px] border-[#43B75D] bg-[#E7F6EE] p-[14px] flex items-center gap-[10px]">
            <img src="/icons/check-circle.svg" alt="" width={20} height={20} />
            <p className="text-[14px] font-semibold text-[#131927]">{syncSuccess}</p>
          </div>
        ) : null}

        {/* Status Card 6.9 */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[12px]">
          {[
            {
              label: "Status",
              value:
                syncError
                  ? "Perlu tindakan"
                  : pendingItems.length > 0
                    ? `${pendingItems.length} menunggu`
                    : "Tersinkron",
              highlight: syncError
                ? "text-[#EE443F]"
                : pendingItems.length > 0
                  ? "text-[#CC8800]"
                  : "text-[#2B8A44]",
            },
            { label: "Terakhir sinkron", value: lastSync, highlight: "text-[#1E2235]" },
            {
              label: "Server database",
              value:
                connectionMode === "supabase"
                  ? "Terhubung Supabase"
                  : "Mode Demo Lokal",
              highlight:
                connectionMode === "supabase" ? "text-[#2B8A44]" : "text-[#4E61F6]",
            },
            {
              label: "Data offline",
              value: `${loadAnakList().length} anak tersinkron`,
              highlight: "text-[#1E2235]",
            },
            { label: "Ruang terpakai", value: "18 MB", highlight: "text-[#1E2235]" },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between text-[14px]">
              <span className="text-[#6B7085]">{row.label}</span>
              <span className={`font-semibold ${row.highlight}`}>{row.value}</span>
            </div>
          ))}
        </section>

        {/* Toggle Simpan Data Kelas untuk Offline */}
        <button
          type="button"
          onClick={() => setOfflineCacheEnabled((prev) => !prev)}
          className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex items-center gap-[12px] text-left cursor-pointer"
        >
          <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0 text-[#4E61F6]">
            <Download className="size-[20px]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235]">
              Simpan data kelas untuk offline
            </p>
            <p className="text-[12px] leading-[16px] text-[#6B7085]">
              Profil anak &amp; kegiatan 2 minggu terakhir
            </p>
          </div>
          <span
            className={`shrink-0 h-[24px] px-[10px] rounded-[8px] text-[11px] font-semibold inline-flex items-center ${
              offlineCacheEnabled
                ? "bg-[#E7F6EE] text-[#2B8A44]"
                : "bg-[#ECEEF4] text-[#6B7085]"
            }`}
          >
            {offlineCacheEnabled ? "Aktif" : "Nonaktif"}
          </span>
        </button>

        <p className="text-[13px] leading-[18px] text-[#6B7085]">
          Catatan yang dibuat saat offline otomatis dikirim begitu internet
          tersambung.
        </p>
      </div>

      <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
        <Button type="button" onClick={handleSyncNow} disabled={isSyncing}>
          {isSyncing
            ? "Menyinkronkan..."
            : syncError
              ? "Coba Sinkronkan Lagi"
              : "Sinkronkan Sekarang"}
        </Button>
      </footer>
    </MobileShell>
  );
}
