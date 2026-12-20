"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PenTool,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { SessionGuard } from "@/components/auth/SessionGuard";
import {
  clearActiveUserProfile,
  clearSensitiveLocalCaches,
  getDefaultProfileForRole,
  loadActiveUserProfile,
  refreshActiveUserProfileFromSupabase,
  type ActiveUserProfile,
} from "@/lib/auth/sessionProfile";
import {
  fetchActivePeriodeFromSupabase,
  fetchRoleNotificationsFromSupabase,
  markNotificationsReadInSupabase,
  type AppNotificationItem,
} from "@/lib/supabase/syncService";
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
    label: "Kurikulum & Periode",
    href: "/operator/kurikulum",
    icon: <BookOpen className="size-[18px]" />,
  },
  {
    label: "Akun & Hak Akses",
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
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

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

  // State Notifikasi Lintas Peran (Kepala PAUD & Operator)
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifItems, setNotifItems] = useState<AppNotificationItem[]>([]);
  const [isLoadingNotif, setIsLoadingNotif] = useState(false);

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

    const syncNotifs = () => {
      fetchRoleNotificationsFromSupabase(expectedRole)
        .then((res) => {
          setNotifItems(res.items);
        })
        .catch(() => {});
    };

    syncActivePeriode();
    syncNotifs();

    const handleDisabled = () => router.push("/masuk");
    const handleSessionExpired = () =>
      router.replace("/masuk?alasan=sesi-berakhir");
    window.addEventListener("pg-periode-updated", syncActivePeriode);
    window.addEventListener("pg-notifikasi-updated", syncNotifs);
    window.addEventListener("pg-account-disabled", handleDisabled);
    window.addEventListener("pg-session-expired", handleSessionExpired);
    return () => {
      window.removeEventListener("pg-periode-updated", syncActivePeriode);
      window.removeEventListener("pg-notifikasi-updated", syncNotifs);
      window.removeEventListener("pg-account-disabled", handleDisabled);
      window.removeEventListener("pg-session-expired", handleSessionExpired);
    };
  }, [router, expectedRole]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notifOpen]);

  const unreadCount = notifItems.filter((n) => n.unread).length;

  const handleToggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      setIsLoadingNotif(true);
      fetchRoleNotificationsFromSupabase(expectedRole)
        .then((res) => setNotifItems(res.items))
        .catch(() => {})
        .finally(() => setIsLoadingNotif(false));
    }
  };

  const handleMarkAllRead = async () => {
    const unreadKeys = notifItems.filter((n) => n.unread).map((n) => n.id);
    setNotifItems((prev) => prev.map((n) => ({ ...n, unread: false })));
    await markNotificationsReadInSupabase(unreadKeys, expectedRole);
  };

  const handleClickNotifItem = (item: AppNotificationItem) => {
    if (item.unread) {
      setNotifItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, unread: false } : n))
      );
      markNotificationsReadInSupabase([item.id], expectedRole).catch(() => {});
    }
    setNotifOpen(false);
  };

  const userInfo = {
    initials: activeProfile.inisial,
    name: activeProfile.nama,
    roleLabel: role === "kepala" ? "Kepala PAUD" : "Operator PAUD",
    email: activeProfile.email,
  };

  const handleLogout = async () => {
    clearActiveUserProfile();
    await clearSensitiveLocalCaches({ preservePendingOfflineQueue: false });
    await fetch("/api/auth/session-window", { method: "DELETE" }).catch(() => {});
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase?.auth.signOut();
    }
    router.push("/masuk");
  };

  const sidebarBody = (onNavigate?: () => void) => (
    <>
      <div className="flex flex-col">
        {/* Brand */}
        <div className="h-[68px] lg:h-[76px] px-[20px] border-b border-[#E6E8EE] flex items-center gap-[12px]">
          <img
            src="/images/logo-bkb-paud-gembira.png"
            alt="Logo BKB PAUD Gembira RW 06"
            width={40}
            height={40}
            className="size-[40px] object-contain shrink-0"
          />
          <div className="min-w-0 pr-6 lg:pr-0">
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
                onClick={onNavigate}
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
      <div className="p-3.5 border-t border-border flex flex-col gap-2.5">
        <div className="flex items-center gap-2.5 px-1.5">
          <Avatar className="size-9 shrink-0">
            <AvatarFallback className="bg-primary text-primary-foreground text-[13px] font-semibold">
              {userInfo.initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[#1E2235] truncate">
              {userInfo.name}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {userInfo.roleLabel}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          fullWidth
          onClick={() => {
            onNavigate?.();
            handleLogout();
          }}
          className="text-[#646464] hover:border-destructive hover:text-destructive hover:bg-[#FDECEC]/40"
        >
          <LogOut className="size-3.5" />
          <span>Keluar</span>
        </Button>
      </div>
    </>
  );

  return (
    <div className="min-h-dvh w-full bg-[#F7F8FA] flex print:block print:min-h-0 print:bg-white">
      <SessionGuard />
      {/* Sidebar Desktop (>= 1024px) */}
      <aside className="hidden lg:flex w-[248px] shrink-0 bg-white border-r border-[#E6E8EE] flex-col justify-between sticky top-0 h-dvh print:hidden">
        {sidebarBody()}
      </aside>

      {/* Slide-Over Drawer Sidenav untuk HP & Tablet (< 1024px) */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="w-[276px] sm:max-w-[280px] p-0 gap-0 flex flex-col justify-between bg-white print:hidden"
        >
          <SheetTitle className="sr-only">
            Menu Navigasi {userInfo.roleLabel}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Pilih halaman manajemen PAUD Gembira RW 06.
          </SheetDescription>
          {sidebarBody(() => setMobileNavOpen(false))}
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col print:block">
        {/* Responsive Sticky Top Bar */}
        <header className="bg-card border-b border-border px-4 sm:px-6 lg:px-7 py-3 lg:py-0 lg:min-h-[76px] flex flex-col justify-center gap-2.5 sticky top-0 z-30 print:hidden">
          <div className="flex items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {/* Tombol Hamburger Menu di HP & Tablet */}
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden size-9 rounded-[10px] border border-[#E6E8EE] bg-white text-[#1E2235] hover:bg-[#F7F8FA] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Menu className="size-[18px]" />
              </button>

              <div className="min-w-0 flex-1">
                <h1 className="text-[16px] sm:text-[18px] lg:text-[20px] font-bold leading-snug text-[#1E2235] truncate">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="hidden sm:block text-[12.5px] lg:text-[13px] leading-[18px] text-muted-foreground truncate">
                    {subtitle}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {wibDate ? (
                <Badge
                  variant="outline"
                  className="hidden xl:inline-flex h-[34px] px-3 rounded-[8px] bg-background text-muted-foreground font-medium"
                >
                  {wibDate} · {wibTime} WIB
                </Badge>
              ) : null}
              <Badge
                variant="secondary"
                className="hidden sm:inline-flex h-[32px] lg:h-[34px] px-2.5 lg:px-3 rounded-[8px] text-[11.5px] lg:text-[12px]"
              >
                {periodeBadge}
              </Badge>

              {/* Lonceng Notifikasi Sinkron Database (Kepala PAUD & Operator) */}
              <div ref={notifContainerRef} className="relative">
                <button
                  type="button"
                  onClick={handleToggleNotif}
                  aria-label="Buka notifikasi"
                  className={`relative size-9 rounded-[10px] border flex items-center justify-center transition-colors cursor-pointer ${
                    notifOpen
                      ? "bg-[#EEF0FE] border-[#4E61F6] text-[#4E61F6]"
                      : "bg-white border-[#E6E8EE] text-[#1E2235] hover:bg-[#F7F8FA]"
                  }`}
                >
                  <Bell className="size-[17px]" />
                  {unreadCount > 0 ? (
                    <span className="absolute -top-[5px] -right-[5px] min-w-[18px] h-[18px] px-[4px] rounded-full bg-[#EE443F] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : null}
                </button>

                {notifOpen ? (
                  <div className="fixed inset-x-3 top-[62px] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-[10px] sm:w-[380px] max-h-[75dvh] sm:max-h-[460px] bg-white border border-[#E6E8EE] rounded-[16px] shadow-[0_12px_36px_rgba(14,16,32,0.14)] flex flex-col overflow-hidden z-50">
                    <div className="px-[16px] py-[12px] border-b border-[#E6E8EE] flex items-center justify-between gap-[8px]">
                      <div>
                        <p className="text-[14px] font-bold text-[#1E2235]">
                          Notifikasi {userInfo.roleLabel}
                        </p>
                        <p className="text-[11px] text-[#6B7085]">
                          Sinkron live dari database Supabase
                        </p>
                      </div>
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[12px] font-semibold text-[#4E61F6] hover:underline cursor-pointer shrink-0"
                        >
                          Tandai dibaca ({unreadCount})
                        </button>
                      ) : null}
                    </div>

                    <div className="flex-1 overflow-y-auto p-[10px] flex flex-col gap-[8px]">
                      {isLoadingNotif && notifItems.length === 0 ? (
                        <div className="py-[32px] flex flex-col items-center justify-center gap-[8px]">
                          <Loader2 className="size-[22px] text-[#4E61F6] animate-spin" />
                          <p className="text-[12px] text-[#6B7085]">
                            Memuat notifikasi...
                          </p>
                        </div>
                      ) : notifItems.length === 0 ? (
                        <div className="py-[32px] px-[16px] text-center flex flex-col items-center gap-[6px]">
                          <Bell className="size-[24px] text-[#9EA2AE]" />
                          <p className="text-[13px] font-semibold text-[#1E2235]">
                            Belum ada notifikasi baru
                          </p>
                          <p className="text-[12px] text-[#6B7085]">
                            {role === "kepala"
                              ? "Pengajuan rapor dari guru mengajar dan unggahan karya terbaru akan muncul di sini."
                              : "Rapor yang telah disetujui Kepala PAUD dan pengingat data kelas akan muncul di sini."}
                          </p>
                        </div>
                      ) : (
                        notifItems.map((item) => (
                          <Link
                            key={item.id}
                            href={item.href}
                            onClick={() => handleClickNotifItem(item)}
                            className={`rounded-[12px] border p-[11px] flex items-start gap-[10px] transition-colors ${
                              item.unread
                                ? "bg-[#EEF0FE]/45 border-[#4E61F6]/35 hover:border-[#4E61F6]"
                                : "bg-white border-[#E6E8EE] hover:bg-[#F7F8FA]"
                            }`}
                          >
                            <div className="size-[34px] rounded-[10px] bg-[#EEF0FE] flex items-center justify-center shrink-0 mt-[1px]">
                              <img src={item.icon} alt="" width={17} height={17} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-semibold text-[#1E2235] leading-[18px]">
                                {item.title}
                              </p>
                              <p className="text-[11.5px] text-[#6B7085] leading-[16px] mt-[2px]">
                                {item.subtitle}
                              </p>
                            </div>
                            {item.unread ? (
                              <span className="shrink-0 h-[20px] px-[7px] rounded-[6px] bg-[#4E61F6] text-white text-[10px] font-semibold inline-flex items-center">
                                Baru
                              </span>
                            ) : null}
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Aksi Header di Tablet/Desktop */}
              {actions ? (
                <div className="hidden md:flex items-center gap-2">{actions}</div>
              ) : null}
            </div>
          </div>

          {/* Baris Aksi Terpisah di Layar HP (< 768px) agar tombol tidak terpotong */}
          {actions ? (
            <div className="flex md:hidden items-center flex-wrap gap-2 pt-2 border-t border-border/70">
              {actions}
            </div>
          ) : null}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-[28px] max-w-[1200px] w-full print:block print:p-0 print:max-w-none">
          {children}
        </main>
      </div>
    </div>
  );
}
