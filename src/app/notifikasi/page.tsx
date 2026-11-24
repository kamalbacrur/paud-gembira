"use client";

import { useState } from "react";
import Link from "next/link";
import { MobileShell } from "@/components/ui/MobileShell";

interface NotifItem {
  id: string;
  group: "Hari ini" | "Minggu ini";
  title: string;
  subtitle: string;
  icon: string;
  href: string;
  unread: boolean;
}

const INITIAL_NOTIFS: NotifItem[] = [
  {
    id: "n-1",
    group: "Hari ini",
    title: "Catatan revisi rapor Bima",
    subtitle: "Bu Sari · 15.10",
    icon: "/icons/chat-bubble.svg",
    href: "/rapor/2",
    unread: true,
  },
  {
    id: "n-2",
    group: "Hari ini",
    title: "Rapor Dimas disetujui",
    subtitle: "Bu Sari · 13.05",
    icon: "/icons/check-circle.svg",
    href: "/rapor/4",
    unread: true,
  },
  {
    id: "n-3",
    group: "Minggu ini",
    title: "7 anak belum diobservasi minggu ini",
    subtitle: "Pengingat · Senin",
    icon: "/icons/clock.svg",
    href: "/anak",
    unread: false,
  },
  {
    id: "n-4",
    group: "Minggu ini",
    title: "3 catatan berhasil dikirim",
    subtitle: "Sinkronisasi · Minggu",
    icon: "/icons/cloud-upload.svg",
    href: "/akun/offline",
    unread: false,
  },
];

export default function NotifikasiPage() {
  const [items, setItems] = useState<NotifItem[]>(INITIAL_NOTIFS);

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
          /* Layar 6.2 Belum ada notifikasi */
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-[12px] py-[48px]">
            <div className="size-[80px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
              <img src="/icons/bell.svg" alt="" width={32} height={32} />
            </div>
            <h2 className="text-[18px] font-semibold text-[#1E2235]">
              Belum ada notifikasi
            </h2>
            <p className="text-[14px] leading-[20px] text-[#6B7085] max-w-[290px]">
              Kabar soal rapor, pengingat observasi, dan status sinkronisasi akan
              muncul di sini.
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
