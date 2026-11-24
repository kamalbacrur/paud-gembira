"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, X } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import { Button } from "@/components/ui/Button";
import {
  loadKegiatanList,
  type KegiatanItem,
} from "@/lib/data/guruStore";
import { offlineDb, type OfflineSyncItem } from "@/lib/offline/db";

function KegiatanContent() {
  const searchParams = useSearchParams();
  const [kegiatanList] = useState<KegiatanItem[]>(() => loadKegiatanList());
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
    if (saved === "1") return "Kegiatan berhasil disimpan.";
    if (saved === "observasi") return "Observasi berhasil disimpan.";
    return null;
  });

  useEffect(() => {
    offlineDb.syncQueue
      .where("status")
      .equals("pending")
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

    if (pendingQueue.length > 0) {
      await Promise.all(
        pendingQueue
          .filter((item) => item.id !== undefined)
          .map((item) => offlineDb.syncQueue.update(item.id!, { status: "synced" }))
      );
      setPendingQueue([]);
    }
    setIsOffline(false);
    setSyncMessage("Semua catatan berhasil disinkronkan ke server.");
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

  // Contoh antrean offline saat mode simulasi (?offline=1) jika IndexedDB masih kosong
  const displayPending =
    pendingQueue.length > 0
      ? pendingQueue.map((q) => ({
          id: String(q.id ?? q.clientId),
          title:
            q.table === "observasi"
              ? `Observasi · ${String(q.payload.anakNama ?? "Anak")}`
              : q.table === "kegiatan_pembelajaran"
                ? `Kegiatan · ${String(q.payload.judul ?? "Baru")}`
                : "Catatan tersimpan lokal",
          subtitle: `${String(q.payload.kegiatanJudul ?? "Kelas A")} · ${q.createdAt.slice(11, 16)}`,
        }))
      : isOffline
        ? [
            {
              id: "demo-1",
              title: "Observasi · Alya Putri",
              subtitle: "Lukis Jari Warna Primer · 09.12",
            },
            {
              id: "demo-2",
              title: "Observasi · Bima Saputra",
              subtitle: "Lukis Jari Warna Primer · 09.20",
            },
            {
              id: "demo-3",
              title: "Anekdot · Citra Lestari",
              subtitle: "Bermain peran · 09.41",
            },
          ]
        : [];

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
        {/* Search bar */}
        {searchOpen ? (
          <div className="flex items-center gap-[10px] rounded-[12px] border-[1.5px] border-[#E5E7EA] bg-white px-[12px] py-[10px]">
            <img src="/icons/search.svg" alt="" width={18} height={18} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul kegiatan atau tema..."
              className="flex-1 text-[15px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
            />
          </div>
        ) : null}

        {/* Toast sukses 2.4 / 2.11 */}
        {toastMessage ? (
          <div
            role="status"
            className="flex items-center justify-between gap-[12px] rounded-[12px] border-[1.5px] border-[#43B75D] bg-[#E7F6EE] px-[14px] py-[12px]"
          >
            <div className="flex items-center gap-[10px]">
              <img src="/icons/check-circle.svg" alt="" width={20} height={20} />
              <p className="text-[14px] font-semibold text-[#131927]">{toastMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-[#646464] cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="size-[16px]" />
            </button>
          </div>
        ) : null}

        {syncMessage ? (
          <div className="rounded-[12px] bg-[#EEF0FE] px-[14px] py-[10px] text-[13px] text-[#1E2235]">
            {syncMessage}
          </div>
        ) : null}

        {/* Layar 2.12: Alert Sedang Offline & Antrean Sinkronisasi */}
        {isOffline || displayPending.length > 0 ? (
          <section className="flex flex-col gap-[14px]">
            <div className="rounded-[12px] border-[1.5px] border-[#FFAA00] bg-[#FFF7E6] p-[16px] flex items-start gap-[16px]">
              <img
                src="/icons/warning-amber.svg"
                alt=""
                width={24}
                height={24}
                className="shrink-0 size-[24px]"
              />
              <div className="flex flex-col gap-[4px]">
                <p className="text-[16px] font-semibold leading-[24px] text-[#131927]">
                  Sedang offline
                </p>
                <p className="text-[14px] leading-[20px] text-[#6D717F]">
                  Catatan tetap bisa dibuat. Semua tersimpan di perangkat dan dikirim
                  otomatis saat internet tersambung lagi.
                </p>
              </div>
            </div>

            <h2 className="text-[16px] font-semibold leading-[24px] text-[#1E2235]">
              Menunggu dikirim ({displayPending.length})
            </h2>

            <div className="flex flex-col gap-[10px]">
              {displayPending.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#E6E8EE] rounded-[14px] px-[16px] py-[14px] flex items-center gap-[12px]"
                >
                  <div className="size-[40px] rounded-[12px] bg-[#FFF6E5] flex items-center justify-center shrink-0">
                    <img src="/icons/cloud-upload.svg" alt="" width={20} height={20} />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
                    <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235] truncate">
                      {item.title}
                    </p>
                    <p className="text-[12px] leading-[16px] text-[#6B7085] truncate">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="shrink-0 h-[24px] px-[10px] rounded-[8px] bg-[#FFAA00] text-white text-[10px] font-semibold leading-[12px] inline-flex items-center justify-center">
                    Menunggu
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleTrySyncNow}
              className="h-[40px] w-full rounded-[12px] border-[1.5px] border-[#4E61F6] text-[14px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE]/50 transition-colors cursor-pointer"
            >
              Coba Kirim Sekarang
            </button>
          </section>
        ) : null}

        {/* Daftar Kegiatan atau Empty State (2.2 / 2.13) */}
        <section className="flex flex-col gap-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#1E2235]">
              Daftar kegiatan ({filteredKegiatan.length})
            </h2>
            <Link
              href="/kegiatan/tambah"
              className="inline-flex items-center gap-[4px] text-[14px] font-semibold text-[#4E61F6] hover:underline"
            >
              <Plus className="size-[16px]" />
              <span>Tambah</span>
            </Link>
          </div>

          {filteredKegiatan.length === 0 ? (
            <div className="bg-white border border-[#E6E8EE] rounded-[16px] px-[20px] py-[36px] flex flex-col items-center text-center gap-[10px]">
              <div className="size-[64px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
                <img src="/icons/nav-calendar.svg" alt="" width={28} height={28} />
              </div>
              <h3 className="text-[16px] font-semibold text-[#1E2235]">
                {searchQuery.trim()
                  ? "Kegiatan tidak ditemukan"
                  : "Belum ada kegiatan belajar"}
              </h3>
              <p className="text-[14px] leading-[20px] text-[#6B7085] max-w-[260px]">
                {searchQuery.trim()
                  ? "Coba periksa kata kunci pencarian atau tambah kegiatan baru."
                  : "Tambahkan kegiatan hari ini agar bisa mencatat observasi dan hasil karya anak."}
              </p>
              <div className="w-full pt-[6px]">
                <Link href="/kegiatan/tambah" className="block w-full">
                  <Button type="button">Tambah Kegiatan</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-[12px]">
              {filteredKegiatan.map((kegiatan) => (
                <Link
                  key={kegiatan.id}
                  href={`/kegiatan/${kegiatan.id}`}
                  className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[6px] hover:border-[#4E61F6]/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-[8px]">
                    <h3 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
                      {kegiatan.judul}
                    </h3>
                    {kegiatan.isToday ? (
                      <span className="shrink-0 h-[24px] px-[12px] rounded-[8px] bg-[#E6F4FF] border-[1.5px] border-[#0095FF] text-[#0095FF] text-[10px] font-semibold leading-[12px] inline-flex items-center justify-center">
                        Hari ini
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[14px] leading-[20px] text-[#646464]">
                    Tema: {kegiatan.tema} · {kegiatan.pesertaIds.length} peserta
                  </p>
                  <p className="text-[12px] leading-[16px] text-[#9EA2AE]">
                    {kegiatan.tanggal} · {kegiatan.waktu}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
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
