"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import {
  fetchRoleNotificationsFromSupabase,
  hydrateGuruDataFromSupabase,
  markNotificationsReadInSupabase,
  type AppNotificationItem,
} from "@/lib/supabase/syncService";

export default function NotifikasiPage() {
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [scopeLabel, setScopeLabel] = useState<string>("");
  const [filterMode, setFilterMode] = useState<"semua" | "belum">("semua");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadNotifs = async () => {
      try {
        const [, res] = await Promise.all([
          hydrateGuruDataFromSupabase(),
          fetchRoleNotificationsFromSupabase("guru"),
        ]);
        if (!cancelled) {
          setItems(res.items);
          setScopeLabel(res.scopeLabel);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadNotifs().catch(() => {
      if (!cancelled) setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const unreadItems = items.filter((n) => n.unread);
  const hasUnread = unreadItems.length > 0;

  const handleMarkAllRead = async () => {
    const unreadKeys = unreadItems.map((n) => n.id);
    setItems((prev) => prev.map((n) => ({ ...n, unread: false })));
    await markNotificationsReadInSupabase(unreadKeys, "guru");
  };

  const handleMarkOneRead = (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
    markNotificationsReadInSupabase([id], "guru").catch(() => {});
  };

  const visibleItems =
    filterMode === "belum" ? items.filter((n) => n.unread) : items;

  const todayItems = visibleItems.filter((n) => n.group === "Hari ini");
  const weekItems = visibleItems.filter((n) => n.group === "Minggu ini");

  return (
    <MobileShell>
      {/* Header 6.1 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
        <Link
          href="/beranda"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
            Notifikasi
          </h1>
          {scopeLabel ? (
            <p className="text-[12px] text-[#6B7085] truncate">
               Lingkup: {scopeLabel}
            </p>
          ) : null}
        </div>
        {hasUnread ? (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="text-[13px] font-semibold text-[#4E61F6] hover:underline cursor-pointer shrink-0"
          >
            Tandai dibaca
          </button>
        ) : null}
      </header>

      {/* Filter Semua vs Belum Dibaca */}
      {!isLoading && items.length > 0 ? (
        <div className="px-[20px] pb-[8px] flex items-center gap-[8px]">
          <button
            type="button"
            onClick={() => setFilterMode("semua")}
            className={`h-[34px] px-[14px] rounded-[10px] text-[13px] font-semibold cursor-pointer transition-colors ${
              filterMode === "semua"
                ? "bg-[#4E61F6] text-white"
                : "bg-white border border-[#E6E8EE] text-[#646464]"
            }`}
          >
            Semua ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("belum")}
            className={`h-[34px] px-[14px] rounded-[10px] text-[13px] font-semibold cursor-pointer transition-colors ${
              filterMode === "belum"
                ? "bg-[#4E61F6] text-white"
                : "bg-white border border-[#E6E8EE] text-[#646464]"
            }`}
          >
            Belum dibaca ({unreadItems.length})
          </button>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[28px] flex flex-col gap-[16px]">
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-[10px] py-[56px]">
            <Loader2 className="size-[26px] text-[#4E61F6] animate-spin" />
            <p className="text-[14px] text-[#6B7085]">
              Menyinkronkan notifikasi dari database...
            </p>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-[12px] py-[48px]">
            <div className="size-[80px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
              <img src="/icons/bell.svg" alt="" width={32} height={32} />
            </div>
            <h2 className="text-[18px] font-semibold text-[#1E2235]">
              {filterMode === "belum"
                ? "Semua notifikasi sudah dibaca"
                : "Belum ada notifikasi"}
            </h2>
            <p className="text-[14px] leading-[20px] text-[#6B7085] max-w-[290px]">
              {filterMode === "belum"
                ? "Tidak ada notifikasi baru yang belum Anda baca saat ini."
                : "Kabar persetujuan rapor, catatan revisi Kepala PAUD, dan pengingat observasi kelas akan muncul otomatis di sini."}
            </p>
          </div>
        ) : (
          <>
            {(
              [
                { label: "Hari ini", list: todayItems },
                { label: "Minggu ini", list: weekItems },
              ] as const
            ).map((section) =>
              section.list.length > 0 ? (
                <section key={section.label} className="flex flex-col gap-[10px]">
                  <p className="text-[12px] font-semibold text-[#6B7085]">
                    {section.label}
                  </p>
                  {section.list.map((notif) => (
                    <Link
                      key={notif.id}
                      href={notif.href}
                      onClick={() => handleMarkOneRead(notif.id)}
                      className={`border rounded-[14px] p-[14px] flex items-center gap-[12px] transition-colors ${
                        notif.unread
                          ? "bg-[#EEF0FE]/40 border-[#4E61F6]/35 hover:border-[#4E61F6]"
                          : "bg-white border-[#E6E8EE] hover:border-[#4E61F6]/50"
                      }`}
                    >
                      <div
                        className={`size-[40px] rounded-[12px] flex items-center justify-center shrink-0 ${
                          notif.category === "revisi"
                            ? "bg-[#FDECEC]"
                            : notif.category === "disetujui"
                              ? "bg-[#E7F6EE]"
                              : "bg-[#EEF0FE]"
                        }`}
                      >
                        <img src={notif.icon} alt="" width={20} height={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235]">
                          {notif.title}
                        </p>
                        <p className="text-[12px] leading-[17px] text-[#6B7085] line-clamp-2 mt-[1px]">
                          {notif.subtitle}
                        </p>
                      </div>
                      {notif.unread ? (
                        <span className="shrink-0 h-[24px] px-[10px] rounded-[8px] bg-[#4E61F6] text-white text-[10px] font-semibold inline-flex items-center">
                          Baru
                        </span>
                      ) : (
                        <img
                          src="/icons/nav-arrow-right.svg"
                          alt=""
                          width={18}
                          height={18}
                        />
                      )}
                    </Link>
                  ))}
                </section>
              ) : null
            )}
          </>
        )}
      </div>
    </MobileShell>
  );
}
