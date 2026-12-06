"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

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
      data-slot="bottom-nav"
      aria-label="Navigasi utama"
      className="shrink-0 z-30 w-full bg-card border-t border-border pt-2 pb-[max(12px,env(safe-area-inset-bottom))] px-2 shadow-[0_-4px_16px_rgba(14,16,32,0.04)]"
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
              className="flex-1 flex flex-col items-center justify-center gap-0.5 py-0.5 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              <img
                src={item.icon}
                alt=""
                width={24}
                height={24}
                className={cn(
                  "size-6 transition-opacity",
                  isActive ? "opacity-100" : "opacity-55"
                )}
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
                className={cn(
                  "text-[10px] font-medium leading-[14px]",
                  isActive ? "text-primary font-semibold" : "text-[#9EA2AE]"
                )}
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
