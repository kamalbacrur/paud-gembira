"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PwaInstallSheet } from "@/components/pwa/PwaInstallSheet";
import {
  loadAnakList,
  loadAnekdotList,
  loadKegiatanList,
  loadObservasiList,
  type AnakItem,
  type AnekdotItem,
  type KegiatanItem,
  type ObservasiItem,
} from "@/lib/data/guruStore";
import {
  fetchActivePeriodeFromSupabase,
  fetchRoleNotificationsFromSupabase,
  hydrateGuruDataFromSupabase,
} from "@/lib/supabase/syncService";
import {
  loadActiveUserProfile,
  refreshActiveUserProfileFromSupabase,
  type ActiveUserProfile,
} from "@/lib/auth/sessionProfile";
import { formatIsoDateToId, useWibClock } from "@/lib/utils/wibDate";

export default function BerandaPage() {
  const [userProfile, setUserProfile] = useState<ActiveUserProfile>(() =>
    loadActiveUserProfile("guru")
  );
  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [kegiatanList, setKegiatanList] = useState<KegiatanItem[]>(() =>
    loadKegiatanList()
  );
  const [observasiList, setObservasiList] = useState<ObservasiItem[]>(() =>
    loadObservasiList()
  );
  const [anekdotList, setAnekdotList] = useState<AnekdotItem[]>(() =>
    loadAnekdotList()
  );
  const [activeSemesterLabel, setActiveSemesterLabel] = useState("Semester 1");
  const [activeDeadlineLabel, setActiveDeadlineLabel] =
    useState("20 Desember 2026");
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const { greeting: wibGreeting, dateLong: wibDate } = useWibClock();

  useEffect(() => {
    refreshActiveUserProfileFromSupabase()
      .then((fresh) => {
        if (fresh) setUserProfile(fresh);
      })
      .catch(() => {});

    fetchActivePeriodeFromSupabase()
      .then((per) => {
        if (per) {
          setActiveSemesterLabel(`Semester ${per.semester}`);
          setActiveDeadlineLabel(
            formatIsoDateToId(per.tanggalSelesai) || per.tanggalSelesai
          );
        }
      })
      .catch(() => {});

    const syncUnreadCount = () => {
      fetchRoleNotificationsFromSupabase("guru")
        .then((res) => setUnreadNotifCount(res.unreadCount))
        .catch(() => {});
    };

    syncUnreadCount();
    window.addEventListener("pg-notifikasi-updated", syncUnreadCount);

    hydrateGuruDataFromSupabase()
      .then((hydrated) => {
        if (hydrated) {
          setAnakList(loadAnakList());
          setKegiatanList(loadKegiatanList());
          setObservasiList(loadObservasiList());
          setAnekdotList(loadAnekdotList());
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("pg-notifikasi-updated", syncUnreadCount);
    };
  }, []);
  const [showInstallSheet, setShowInstallSheet] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const seen = window.sessionStorage.getItem("pg_pwa_prompt_seen");
    if (!seen) {
      window.sessionStorage.setItem("pg_pwa_prompt_seen", "1");
      return true;
    }
    return false;
  });

  const observedAnakCount = new Set(observasiList.map((o) => o.anakId)).size;
  const totalAnak = anakList.length;
  const anekdotCount = anekdotList.length;
  const todayKegiatan = kegiatanList.filter((k) => k.isToday);
  const displayKegiatan =
    todayKegiatan.length > 0 ? todayKegiatan : kegiatanList.slice(0, 1);

  const observedPct =
    totalAnak > 0 ? Math.round((observedAnakCount / totalAnak) * 100) : 0;

  return (
    <MobileShell>
      {/* Header Guru */}
      <header className="flex items-center gap-3 px-5 pt-4 pb-2">
        <Link href="/akun" aria-label="Buka profil dan pengaturan" className="shrink-0">
          <Avatar className="size-12 hover:opacity-90 transition-opacity">
            <AvatarFallback className="bg-primary text-primary-foreground text-[18px] font-semibold">
              {userProfile.inisial}
            </AvatarFallback>
          </Avatar>
        </Link>
        <Link href="/akun" className="flex-1 min-w-0 flex flex-col">
          <h1 className="text-[18px] font-semibold leading-[26px] text-foreground truncate">
            {wibGreeting}, {userProfile.nama}
          </h1>
          <p className="text-[14px] leading-[20px] text-[#646464] truncate">
            {userProfile.kelas} · {wibDate}
          </p>
        </Link>
        <Button
          asChild
          variant="outline"
          size="icon"
          className="relative size-10 rounded-full shrink-0"
        >
          <Link href="/notifikasi" aria-label="Buka notifikasi">
            <img src="/icons/bell.svg" alt="" width={20} height={20} />
            {unreadNotifCount > 0 ? (
              <span className="absolute -top-[3px] -right-[3px] min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
              </span>
            ) : null}
          </Link>
        </Button>
      </header>

      {/* Konten Utama */}
      <div className="flex-1 overflow-y-auto px-5 pt-3 pb-6 flex flex-col gap-5">
        {/* Banner Rapor Semester */}
        <Card className="rounded-[16px] bg-secondary border-secondary p-4 gap-3 shadow-none">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-[12px] bg-primary flex items-center justify-center shrink-0">
              <img src="/icons/magic-wand.svg" alt="" width={22} height={22} />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <h2 className="text-[16px] font-semibold leading-[24px] text-foreground">
                Rapor {activeSemesterLabel} sudah dibuka
              </h2>
              <p className="text-[14px] leading-[20px] text-[#646464]">
                Draf rapor bisa disusun otomatis dari catatan yang sudah ada. Batas
                pengumpulan {activeDeadlineLabel}.
              </p>
            </div>
          </div>

          <Button asChild size="default" fullWidth>
            <Link href="/rapor">
              <span>Susun Draf Rapor</span>
              <img src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            </Link>
          </Button>
        </Card>

        {/* Catat Cepat */}
        <section className="flex flex-col gap-3">
          <h2 className="text-[16px] font-semibold leading-[24px] text-foreground">
            Catat cepat
          </h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                href: "/catatan",
                icon: "/icons/chat-bubble.svg",
                label: "Catat Anekdot",
              },
              {
                href: "/observasi/catat",
                icon: "/icons/clipboard-check.svg",
                label: "Catat Observasi",
              },
              {
                href: "/catatan?tab=karya",
                icon: "/icons/media-image.svg",
                label: "Unggah Karya",
              },
            ].map((action) => (
              <Card
                key={action.href}
                className="p-0 gap-0 rounded-[16px] hover:border-primary/50 transition-colors"
              >
                <Link
                  href={action.href}
                  className="p-3 flex flex-col items-center justify-center gap-2.5 h-full"
                >
                  <div className="size-11 rounded-[12px] bg-secondary flex items-center justify-center">
                    <img src={action.icon} alt="" width={24} height={24} />
                  </div>
                  <span className="text-[14px] font-medium leading-[20px] text-foreground text-center">
                    {action.label}
                  </span>
                </Link>
              </Card>
            ))}
          </div>
        </section>

        {/* Minggu Ini */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-foreground">
              Minggu ini
            </h2>
            <Link
              href="/anak"
              className="text-[14px] font-semibold leading-[20px] text-primary hover:underline"
            >
              Data anak
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-0 gap-0 rounded-[16px] hover:border-primary/50 transition-colors">
              <Link href="/anak" className="p-4 flex flex-col gap-1.5">
                <p className="text-[22px] font-bold leading-[30px] text-foreground">
                  {observedAnakCount}/{totalAnak}
                </p>
                <p className="text-[14px] leading-[20px] text-[#646464]">
                  Anak sudah diobservasi
                </p>
                <Progress value={observedPct} className="h-1.5 mt-1" />
              </Link>
            </Card>
            <Card className="p-0 gap-0 rounded-[16px] hover:border-primary/50 transition-colors">
              <Link href="/catatan?tab=anekdot" className="p-4 flex flex-col gap-1">
                <p className="text-[22px] font-bold leading-[30px] text-foreground">
                  {anekdotCount}
                </p>
                <p className="text-[14px] leading-[20px] text-[#646464]">
                  Catatan anekdot baru
                </p>
              </Link>
            </Card>
          </div>
        </section>

        {/* Kegiatan Hari Ini */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-foreground">
              Kegiatan hari ini
            </h2>
            <Link
              href="/kegiatan"
              className="text-[14px] font-semibold leading-[20px] text-primary hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          {displayKegiatan.length === 0 ? (
            <Card className="rounded-[16px] p-4 gap-2 items-start">
              <p className="text-[15px] font-semibold text-foreground">
                Belum ada kegiatan hari ini
              </p>
              <p className="text-[14px] text-[#646464]">
                Tambahkan kegiatan belajar untuk mulai mencatat observasi anak.
              </p>
              <Button asChild size="sm" className="mt-1">
                <Link href="/kegiatan/tambah">+ Tambah Kegiatan</Link>
              </Button>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {displayKegiatan.map((kegiatan) => (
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
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>

      <BottomNav />

      <PwaInstallSheet
        open={showInstallSheet}
        onClose={() => setShowInstallSheet(false)}
      />
    </MobileShell>
  );
}
