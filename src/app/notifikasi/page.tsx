"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MobileShell } from "@/components/ui/MobileShell";
import {
  findAnakById,
  loadAnakList,
  loadObservasiList,
  loadRaporList,
} from "@/lib/data/guruStore";
import { offlineDb } from "@/lib/offline/db";
import { hydrateGuruDataFromSupabase } from "@/lib/supabase/syncService";

interface NotifItem {
  id: string;
  group: "Hari ini" | "Minggu ini";
  title: string;
  subtitle: string;
  icon: string;
  href: string;
  unread: boolean;
}

export default function NotifikasiPage() {
  const [items, setItems] = useState<NotifItem[]>([]);

  useEffect(() => {
    const buildDynamicNotifs = async () => {
      await hydrateGuruDataFromSupabase();
      const raporList = loadRaporList();
      const anakList = loadAnakList();
      const observedIds = new Set(loadObservasiList().map((o) => o.anakId));
      const pendingSync = await offlineDb.syncQueue
        .where("status")
        .anyOf("pending", "failed")
        .count()
        .catch(() => 0);

      const generated: NotifItem[] = [];

      for (const r of raporList) {
        const anak = findAnakById(r.anakId);
        if (r.status === "revisi") {
          generated.push({
            id: `rev-${r.anakId}`,
            group: "Hari ini",
            title: `Catatan revisi rapor ${anak.nama}`,
            subtitle: "Kepala PAUD · Perlu diperbaiki",
            icon: "/icons/chat-bubble.svg",
            href: `/rapor/${r.anakId}`,
            unread: true,
          });
        } else if (r.status === "disetujui") {
          generated.push({
            id: `app-${r.anakId}`,
            group: "Hari ini",
            title: `Rapor ${anak.nama} telah disetujui`,
            subtitle: `Kepala PAUD · ${r.tanggalDisetujui ?? "Siap diunduh"}`,
            icon: "/icons/check-circle.svg",
            href: `/rapor/${r.anakId}`,
            unread: true,
          });
        }
      }

      const belumCount = anakList.filter((a) => !observedIds.has(a.id)).length;
      if (belumCount > 0) {
        generated.push({
          id: "obs-reminder",
          group: "Minggu ini",
          title: `${belumCount} anak belum diobservasi`,
          subtitle: "Pengingat observasi kelas",
          icon: "/icons/clock.svg",
          href: "/anak",
          unread: false,
        });
      }

      if (pendingSync > 0) {
        generated.push({
          id: "sync-pending",
          group: "Hari ini",
          title: `${pendingSync} catatan menunggu sinkronisasi`,
          subtitle: "Ketuk untuk kirim ke server",
          icon: "/icons/cloud-upload.svg",
          href: "/akun/offline",
          unread: true,
        });
      }

      setItems(generated);
    };

    buildDynamicNotifs().catch(() => {});
  }, []);

  const hasUnread = items.some((n) => n.unread);

  const markAllRead = () => {
    setItems((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const todayItems = items.filter((n) => n.group === "Hari ini");
  const weekItems = items.filter((n) => n.group === "Minggu ini");

  return (
    <MobileShell>
      {/* Header 6.1 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <Link
          href="/beranda"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Notifikasi
        </h1>
        {hasUnread ? (
          <button
            type="button"
            onClick={markAllRead}
            className="text-[14px] font-semibold text-[#4E61F6] hover:underline cursor-pointer"
          >
            Tandai dibaca
          </button>
        ) : null}
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[28px] flex flex-col gap-[16px]">
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-[12px] py-[48px]">
            <div className="size-[80px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
              <img src="/icons/bell.svg" alt="" width={32} height={32} />
            </div>
            <h2 className="text-[18px] font-semibold text-[#1E2235]">
              Belum ada notifikasi
            </h2>
            <p className="text-[14px] leading-[20px] text-[#6B7085] max-w-[290px]">
              Kabar persetujuan rapor, catatan revisi Kepala PAUD, dan pengingat
              observasi akan muncul otomatis di sini.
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
                      onClick={() =>
                        setItems((prev) =>
                          prev.map((n) =>
                            n.id === notif.id ? { ...n, unread: false } : n
                          )
                        )
                      }
                      className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px] hover:border-[#4E61F6]/50 transition-colors"
                    >
                      <div className="size-[40px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
                        <img src={notif.icon} alt="" width={20} height={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235]">
                          {notif.title}
                        </p>
                        <p className="text-[12px] leading-[16px] text-[#6B7085]">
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
