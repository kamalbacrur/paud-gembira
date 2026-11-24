"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavItem {
  label: string;
  href: string;
  icon: string;
  matchPrefixes: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Beranda",
    href: "/beranda",
    icon: "/icons/nav-home.svg",
    matchPrefixes: ["/beranda"],
  },
  {
    label: "Kegiatan",
    href: "/kegiatan",
    icon: "/icons/nav-calendar.svg",
    matchPrefixes: ["/kegiatan", "/observasi"],
  },
  {
    label: "Catatan",
    href: "/catatan",
    icon: "/icons/nav-notes.svg",
    matchPrefixes: ["/catatan"],
  },
  {
    label: "Rapor",
    href: "/rapor",
    icon: "/icons/nav-rapor.svg",
    matchPrefixes: ["/rapor"],
  },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky bottom-0 z-30 w-full bg-white border-t border-[#E6E8EE] pt-[8px] pb-[12px] px-[8px]"
    >
      <div className="flex items-center justify-between w-full">
        {NAV_ITEMS.map((item) => {
          const isActive = item.matchPrefixes.some((prefix) =>
            pathname.startsWith(prefix)
          );

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex-1 flex flex-col items-center justify-center gap-[2px] py-[2px]"
            >
              <img
                src={item.icon}
                alt=""
                width={24}
                height={24}
                className={`size-[24px] transition-opacity ${
                  isActive ? "opacity-100" : "opacity-55"
                }`}
                style={
                  isActive
                    ? {
                        filter:
                          "brightness(0) saturate(100%) invert(32%) sepia(93%) saturate(2697%) hue-rotate(227deg) brightness(98%) contrast(97%)",
                      }
                    : undefined
                }
              />
              <span
                className={`text-[10px] font-medium leading-[14px] ${
                  isActive ? "text-[#4E61F6]" : "text-[#9EA2AE]"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
