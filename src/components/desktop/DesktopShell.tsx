"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  PenTool,
  ShieldCheck,
  Users,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  clearActiveUserProfile,
  getDefaultProfileForRole,
  loadActiveUserProfile,
  refreshActiveUserProfileFromSupabase,
  type ActiveUserProfile,
} from "@/lib/auth/sessionProfile";
import { fetchActivePeriodeFromSupabase } from "@/lib/supabase/syncService";
import { useWibClock } from "@/lib/utils/wibDate";

interface DesktopNavItem {
  label: string;
  href: string;
  icon: ReactNode;
}

const KEPALA_NAV: DesktopNavItem[] = [
  {
    label: "Dasbor & Tinjau Rapor",
    href: "/kepala",
    icon: <FileCheck2 className="size-[18px]" />,
  },
  {
    label: "Rekapitulasi",
    href: "/kepala/rekapitulasi",
    icon: <BarChart3 className="size-[18px]" />,
  },
  {
    label: "Data Guru",
    href: "/kepala/guru",
    icon: <Users className="size-[18px]" />,
  },
  {
    label: "Tanda Tangan Digital",
    href: "/kepala/tanda-tangan",
    icon: <PenTool className="size-[18px]" />,
  },
];

const OPERATOR_NAV: DesktopNavItem[] = [
  {
    label: "Dasbor Operator",
    href: "/operator",
    icon: <LayoutDashboard className="size-[18px]" />,
  },
  {
    label: "Data Anak & Rapor",
    href: "/operator/anak",
    icon: <GraduationCap className="size-[18px]" />,
  },
  {
    label: "Guru & Kelas",
    href: "/operator/guru-kelas",
    icon: <Users className="size-[18px]" />,
  },
  {
    label: "Kurikulum & Templat",
    href: "/operator/kurikulum",
    icon: <BookOpen className="size-[18px]" />,
  },
  {
    label: "Akun Pengguna",
    href: "/operator/pengguna",
    icon: <ShieldCheck className="size-[18px]" />,
  },
];

interface DesktopShellProps {
  role: "kepala" | "operator";
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function DesktopShell({
  role,
  title,
  subtitle,
  actions,
  children,
}: DesktopShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = role === "kepala" ? KEPALA_NAV : OPERATOR_NAV;
  const { dateLong: wibDate, time: wibTime } = useWibClock();
  const expectedRole = role === "kepala" ? "kepala_paud" : "operator";
  const [activeProfile, setActiveProfile] = useState<ActiveUserProfile>(() => {
    const loaded = loadActiveUserProfile(expectedRole);
    return loaded.peran === expectedRole
      ? loaded
      : getDefaultProfileForRole(expectedRole);
  });

  const [periodeBadge, setPeriodeBadge] = useState("Semester 1 · 2026/2027");

  useEffect(() => {
    refreshActiveUserProfileFromSupabase()
      .then((fresh) => {
        if (fresh) setActiveProfile(fresh);
      })
      .catch(() => {});

    const syncActivePeriode = () => {
      fetchActivePeriodeFromSupabase()
        .then((per) => {
          if (per) {
            setPeriodeBadge(`Semester ${per.semester} · ${per.tahunAjaran}`);
          }
        })
        .catch(() => {});
    };

    syncActivePeriode();
    const handleDisabled = () => router.push("/masuk");
    window.addEventListener("pg-periode-updated", syncActivePeriode);
    window.addEventListener("pg-account-disabled", handleDisabled);
    return () => {
      window.removeEventListener("pg-periode-updated", syncActivePeriode);
      window.removeEventListener("pg-account-disabled", handleDisabled);
    };
  }, [router]);

  const userInfo = {
    initials: activeProfile.inisial,
    name: activeProfile.nama,
    roleLabel: role === "kepala" ? "Kepala PAUD" : "Operator PAUD",
    email: activeProfile.email,
  };

  const handleLogout = async () => {
    clearActiveUserProfile();
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase?.auth.signOut();
    }
    router.push("/masuk");
  };

  return (
    <div className="min-h-dvh w-full bg-[#F7F8FA] flex">
      {/* Sidebar 248px */}
      <aside className="w-[248px] shrink-0 bg-white border-r border-[#E6E8EE] flex flex-col justify-between sticky top-0 h-dvh print:hidden">
        <div className="flex flex-col">
          {/* Brand */}
          <div className="h-[76px] px-[20px] border-b border-[#E6E8EE] flex items-center gap-[12px]">
            <div className="size-[40px] rounded-[12px] bg-[#4E61F6] flex items-center justify-center shrink-0">
              <img src="/icons/book.svg" alt="" width={22} height={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[16px] font-semibold leading-[22px] text-[#0E0E0E] truncate">
                PAUD Gembira
              </p>
              <p className="text-[12px] leading-[16px] text-[#6B7085] truncate">
                {userInfo.roleLabel} · RW 06
              </p>
            </div>
          </div>

          {/* Menu */}
          <nav className="p-[14px] flex flex-col gap-[6px]">
            {navItems.map((item) => {
              const isActive =
                item.href === "/kepala" || item.href === "/operator"
                  ? pathname === item.href
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`h-[44px] px-[12px] rounded-[12px] flex items-center gap-[10px] text-[14px] font-semibold transition-colors ${
                    isActive
                      ? "bg-[#EEF0FE] text-[#4E61F6]"
                      : "text-[#646464] hover:bg-[#F7F8FA] hover:text-[#1E2235]"
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-[14px] border-t border-[#E6E8EE] flex flex-col gap-[10px]">
          <div className="flex items-center gap-[10px] px-[6px]">
            <div className="size-[36px] rounded-full bg-[#4E61F6] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
              {userInfo.initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[#1E2235] truncate">
                {userInfo.name}
              </p>
              <p className="text-[11px] text-[#6B7085] truncate">
                {userInfo.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="h-[38px] w-full rounded-[10px] border border-[#E6E8EE] text-[13px] font-semibold text-[#646464] hover:border-[#EE443F] hover:text-[#EE443F] hover:bg-[#FDECEC]/40 flex items-center justify-center gap-[8px] transition-colors cursor-pointer"
          >
            <LogOut className="size-[15px]" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar 76px */}
        <header className="h-[76px] bg-white border-b border-[#E6E8EE] px-[28px] flex items-center justify-between gap-[16px] sticky top-0 z-20 print:hidden">
          <div className="min-w-0">
            <h1 className="text-[20px] font-bold leading-[28px] text-[#1E2235] truncate">
              {title}
            </h1>
            {subtitle ? (
              <p className="text-[13px] leading-[18px] text-[#6B7085] truncate">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-[12px] shrink-0">
            {wibDate ? (
              <span className="hidden md:inline-flex h-[32px] px-[12px] rounded-[8px] bg-[#F7F8FA] border border-[#E6E8EE] text-[#6B7085] text-[12px] font-medium items-center">
                {wibDate} · {wibTime} WIB
              </span>
            ) : null}
            <span className="h-[32px] px-[12px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
              {periodeBadge}
            </span>
            {actions}
          </div>
        </header>

        <main className="flex-1 p-[28px] max-w-[1200px] w-full">{children}</main>
      </div>
    </div>
  );
}
