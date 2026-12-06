"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Plus, Search, X } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  loadKegiatanList,
  type KegiatanItem,
} from "@/lib/data/guruStore";
import { offlineDb, type OfflineSyncItem } from "@/lib/offline/db";
import {
  flushOfflineSyncQueue,
  hydrateGuruDataFromSupabase,
} from "@/lib/supabase/syncService";

function KegiatanContent() {
  const searchParams = useSearchParams();
  const [kegiatanList, setKegiatanList] = useState<KegiatanItem[]>(() =>
    loadKegiatanList()
  );
  const [pendingQueue, setPendingQueue] = useState<OfflineSyncItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isOffline, setIsOffline] = useState<boolean>(() => {
    const offlineParam = searchParams.get("offline") === "1";
    return offlineParam || (typeof navigator !== "undefined" && !navigator.onLine);
  });
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(() => {
    const saved = searchParams.get("tersimpan");
    if (saved === "1") return "Kegiatan berhasil disimpan ke database.";
    if (saved === "observasi") return "Observasi berhasil disimpan ke database.";
    return null;
  });

  useEffect(() => {
    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) setKegiatanList(loadKegiatanList());
      })
      .catch(() => {});

    offlineDb.syncQueue
      .where("status")
      .anyOf("pending", "failed")
      .toArray()
      .then((items) => setPendingQueue(items))
      .catch(() => {});

    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  const handleTrySyncNow = async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncMessage("Masih belum ada koneksi internet. Data tetap aman di perangkat.");
      return;
    }

    const res = await flushOfflineSyncQueue();
    const remaining = await offlineDb.syncQueue
      .where("status")
      .anyOf("pending", "failed")
      .toArray();
    setPendingQueue(remaining);
    setIsOffline(false);
    setSyncMessage(
      res.syncedCount > 0
        ? `${res.syncedCount} catatan offline berhasil disinkronkan ke Supabase.`
        : "Semua catatan sudah tersinkron dengan server."
    );
  };

  const filteredKegiatan = kegiatanList.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.judul.toLowerCase().includes(q) ||
      item.tema.toLowerCase().includes(q) ||
      item.aspek.toLowerCase().includes(q)
    );
  });

  const displayPending = pendingQueue.map((q) => ({
    id: String(q.id ?? q.clientId),
    title:
      q.table === "observasi"
        ? "Observasi tersimpan offline"
        : q.table === "kegiatan_pembelajaran"
          ? `Kegiatan · ${String(q.payload.judul_kegiatan ?? q.payload.judul ?? "Baru")}`
          : "Catatan tersimpan lokal",
    subtitle: `Menunggu koneksi · ${q.createdAt.slice(11, 16)}`,
  }));

  return (
    <MobileShell>
      {/* Header */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Kegiatan Pembelajaran
        </h1>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((prev) => !prev);
            if (searchOpen) setSearchQuery("");
          }}
          aria-label="Cari kegiatan"
          className="size-[36px] rounded-full flex items-center justify-center hover:bg-white cursor-pointer"
        >
          {searchOpen ? (
            <X className="size-[20px] text-[#1E2235]" />
          ) : (
            <img src="/icons/search.svg" alt="" width={22} height={22} />
          )}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[24px] flex flex-col gap-[16px]">
        {/* Search bar berbasis Input shadcn/ui */}
        {searchOpen ? (
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul kegiatan atau tema..."
            leftIcon={<Search className="size-4.5 text-[#9EA2AE]" />}
          />
        ) : null}

        {/* Toast sukses 2.4 / 2.11 */}
        {toastMessage ? (
          <Alert variant="success" className="py-3 px-3.5">
            <CheckCircle2 className="size-5" />
            <div className="flex items-center justify-between gap-2 col-start-2">
              <p className="text-[14px] font-semibold text-[#131927]">{toastMessage}</p>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="text-[#646464] cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="size-4" />
              </button>
            </div>
          </Alert>
        ) : null}

        {syncMessage ? (
          <Alert variant="info" className="py-2.5 px-3.5">
            <AlertDescription>{syncMessage}</AlertDescription>
          </Alert>
        ) : null}

        {/* Layar 2.12: Alert Sedang Offline & Antrean Sinkronisasi */}
        {isOffline || displayPending.length > 0 ? (
          <section className="flex flex-col gap-3.5">
            <Alert variant="warning">
              <AlertTriangle className="size-5" />
              <AlertTitle>Sedang offline</AlertTitle>
              <AlertDescription>
                Catatan tetap bisa dibuat. Semua tersimpan di perangkat dan dikirim
                otomatis saat internet tersambung lagi.
              </AlertDescription>
            </Alert>

            <h2 className="text-[16px] font-semibold leading-[24px] text-[#1E2235]">
              Menunggu dikirim ({displayPending.length})
            </h2>

            <div className="flex flex-col gap-2.5">
              {displayPending.map((item) => (
                <Card
                  key={item.id}
                  className="rounded-[14px] px-4 py-3.5 flex-row items-center gap-3"
                >
                  <div className="size-10 rounded-[12px] bg-[#FFF6E5] flex items-center justify-center shrink-0">
                    <img src="/icons/cloud-upload.svg" alt="" width={20} height={20} />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235] truncate">
                      {item.title}
                    </p>
                    <p className="text-[12px] leading-[16px] text-muted-foreground truncate">
                      {item.subtitle}
                    </p>
                  </div>
                  <Badge variant="warning" className="rounded-[8px]">
                    Menunggu
                  </Badge>
                </Card>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="default"
              fullWidth
              onClick={handleTrySyncNow}
              className="border-primary text-primary hover:bg-secondary/60"
            >
              Coba Kirim Sekarang
            </Button>
          </section>
        ) : null}

        {/* Daftar Kegiatan atau Empty State (2.2 / 2.13) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#1E2235]">
              Daftar kegiatan ({filteredKegiatan.length})
            </h2>
            <Link
              href="/kegiatan/tambah"
              className="inline-flex items-center gap-1 text-[14px] font-semibold text-primary hover:underline"
            >
              <Plus className="size-4" />
              <span>Tambah</span>
            </Link>
          </div>

          {filteredKegiatan.length === 0 ? (
            <Card className="rounded-[16px] px-5 py-9 items-center text-center gap-2.5">
              <div className="size-16 rounded-full bg-secondary flex items-center justify-center">
                <img src="/icons/nav-calendar.svg" alt="" width={28} height={28} />
              </div>
              <h3 className="text-[16px] font-semibold text-[#1E2235]">
                {searchQuery.trim()
                  ? "Kegiatan tidak ditemukan"
                  : "Belum ada kegiatan belajar"}
              </h3>
              <p className="text-[14px] leading-[20px] text-muted-foreground max-w-[260px]">
                {searchQuery.trim()
                  ? "Coba periksa kata kunci pencarian atau tambah kegiatan baru."
                  : "Tambahkan kegiatan hari ini agar bisa mencatat observasi dan hasil karya anak."}
              </p>
              <div className="w-full pt-1.5">
                <Button asChild fullWidth>
                  <Link href="/kegiatan/tambah">Tambah Kegiatan</Link>
                </Button>
              </div>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredKegiatan.map((kegiatan) => (
                <Card
                  key={kegiatan.id}
                  className="p-0 gap-0 rounded-[16px] hover:border-primary/50 transition-colors"
                >
                  <Link
                    href={`/kegiatan/${kegiatan.id}`}
                    className="p-4 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[16px] font-semibold leading-[24px] text-foreground">
                        {kegiatan.judul}
                      </h3>
                      {kegiatan.isToday ? (
                        <Badge
                          variant="secondary"
                          className="bg-[#E6F4FF] border border-[#0095FF]/40 text-[#0095FF]"
                        >
                          Hari ini
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-[14px] leading-[20px] text-[#646464]">
                      Tema: {kegiatan.tema} · {kegiatan.pesertaIds.length} peserta
                    </p>
                    <p className="text-[12px] leading-[16px] text-[#9EA2AE]">
                      {kegiatan.tanggal} · {kegiatan.waktu}
                    </p>
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Fixed Action Bar di atas BottomNav agar tombol Tambah Kegiatan selalu siap ketuk */}
      <div className="shrink-0 bg-card border-t border-border px-5 py-2.5 shadow-[0_-4px_14px_rgba(14,16,32,0.03)]">
        <Button asChild fullWidth size="default">
          <Link href="/kegiatan/tambah">
            <Plus className="size-4" />
            <span>Tambah Kegiatan</span>
          </Link>
        </Button>
      </div>

      <BottomNav />
    </MobileShell>
  );
}

export default function KegiatanPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat kegiatan...
          </div>
        </MobileShell>
      }
    >
      <KegiatanContent />
    </Suspense>
  );
}
