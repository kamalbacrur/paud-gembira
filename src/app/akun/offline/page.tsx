"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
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
          <Alert variant="success">
            <CheckCircle2 className="size-5" />
            <AlertTitle>{syncSuccess}</AlertTitle>
          </Alert>
        ) : null}

        {/* Status Card 6.9 */}
        <Card className="rounded-[16px] p-4 gap-3">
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
                ? "text-destructive"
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
                connectionMode === "supabase" ? "text-[#2B8A44]" : "text-primary",
            },
            {
              label: "Data offline",
              value: `${loadAnakList().length} anak tersinkron`,
              highlight: "text-[#1E2235]",
            },
            { label: "Ruang terpakai", value: "18 MB", highlight: "text-[#1E2235]" },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between text-[14px]">
              <span className="text-muted-foreground">{row.label}</span>
              <span className={`font-semibold ${row.highlight}`}>{row.value}</span>
            </div>
          ))}
        </Card>

        {/* Toggle Simpan Data Kelas untuk Offline berbasis Switch shadcn/ui */}
        <Card className="rounded-[16px] p-4 flex-row items-center gap-3">
          <div className="size-10 rounded-[12px] bg-secondary flex items-center justify-center shrink-0 text-primary">
            <Download className="size-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235]">
              Simpan data kelas untuk offline
            </p>
            <p className="text-[12px] leading-[16px] text-muted-foreground">
              Profil anak &amp; kegiatan 2 minggu terakhir
            </p>
          </div>
          <Switch
            checked={offlineCacheEnabled}
            onCheckedChange={setOfflineCacheEnabled}
            aria-label="Simpan data kelas untuk offline"
          />
        </Card>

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
