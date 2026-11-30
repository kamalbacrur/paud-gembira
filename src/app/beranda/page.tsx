"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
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

  return (
    <MobileShell>
      {/* Header Guru */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[8px]">
        <Link
          href="/akun"
          aria-label="Buka profil dan pengaturan"
          className="size-[48px] rounded-full bg-[#4E61F6] text-white flex items-center justify-center shrink-0 text-[20px] font-semibold hover:bg-[#3D50E0] transition-colors"
        >
          {userProfile.inisial}
        </Link>
        <Link href="/akun" className="flex-1 min-w-0 flex flex-col">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E] truncate">
            {wibGreeting}, {userProfile.nama}
          </h1>
          <p className="text-[14px] leading-[20px] text-[#646464] truncate">
            {userProfile.kelas} · {wibDate}
          </p>
        </Link>
        <Link
          href="/notifikasi"
          aria-label="Buka notifikasi"
          className="relative size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 hover:bg-[#F7F8FA]"
        >
          <img src="/icons/bell.svg" alt="" width={20} height={20} />
          {unreadNotifCount > 0 ? (
            <span className="absolute -top-[3px] -right-[3px] min-w-[18px] h-[18px] px-[4px] rounded-full bg-[#EE443F] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
              {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
            </span>
          ) : null}
        </Link>
      </header>

      {/* Konten Utama */}
      <div className="flex-1 overflow-y-auto px-[20px] pt-[12px] pb-[24px] flex flex-col gap-[20px]">
        {/* Banner Rapor Semester 1 */}
        <section className="rounded-[16px] bg-[#EEF0FE] border border-[#EEF0FE] p-[16px] flex flex-col gap-[12px]">
          <div className="flex items-start gap-[12px]">
            <div className="size-[40px] rounded-[12px] bg-[#4E61F6] flex items-center justify-center shrink-0">
              <img src="/icons/magic-wand.svg" alt="" width={22} height={22} />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
              <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
                Rapor {activeSemesterLabel} sudah dibuka
              </h2>
              <p className="text-[14px] leading-[20px] text-[#646464]">
                Draf rapor bisa disusun otomatis dari catatan yang sudah ada. Batas
                pengumpulan {activeDeadlineLabel}.
              </p>
            </div>
          </div>

          <Link
            href="/rapor"
            className="h-[40px] w-full rounded-[12px] bg-[#4E61F6] hover:bg-[#3D50E0] text-white text-[14px] font-semibold leading-[16px] flex items-center justify-center gap-[8px] transition-colors"
          >
            <span>Susun Draf Rapor</span>
            <img src="/icons/arrow-right.svg" alt="" width={20} height={20} />
          </Link>
        </section>

        {/* Catat Cepat */}
        <section className="flex flex-col gap-[12px]">
          <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
            Catat cepat
          </h2>
          <div className="grid grid-cols-3 gap-[12px]">
            <Link
              href="/catatan"
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[12px] flex flex-col items-center justify-center gap-[10px] hover:border-[#4E61F6]/50 transition-colors"
            >
              <div className="size-[44px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center">
                <img src="/icons/chat-bubble.svg" alt="" width={24} height={24} />
              </div>
              <span className="text-[14px] font-medium leading-[20px] text-[#0E0E0E] text-center">
                Catat Anekdot
              </span>
            </Link>

            <Link
              href="/observasi/catat"
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[12px] flex flex-col items-center justify-center gap-[10px] hover:border-[#4E61F6]/50 transition-colors"
            >
              <div className="size-[44px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center">
                <img src="/icons/clipboard-check.svg" alt="" width={24} height={24} />
              </div>
              <span className="text-[14px] font-medium leading-[20px] text-[#0E0E0E] text-center">
                Catat Observasi
              </span>
            </Link>

            <Link
              href="/catatan?tab=karya"
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[12px] flex flex-col items-center justify-center gap-[10px] hover:border-[#4E61F6]/50 transition-colors"
            >
              <div className="size-[44px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center">
                <img src="/icons/media-image.svg" alt="" width={24} height={24} />
              </div>
              <span className="text-[14px] font-medium leading-[20px] text-[#0E0E0E] text-center">
                Unggah Karya
              </span>
            </Link>
          </div>
        </section>

        {/* Minggu Ini */}
        <section className="flex flex-col gap-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
              Minggu ini
            </h2>
            <Link
              href="/anak"
              className="text-[14px] font-semibold leading-[20px] text-[#4E61F6] hover:underline"
            >
              Data anak
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-[16px]">
            <Link
              href="/anak"
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[4px] hover:border-[#4E61F6]/50 transition-colors"
            >
              <p className="text-[22px] font-bold leading-[30px] text-[#0E0E0E]">
                {observedAnakCount}/{totalAnak}
              </p>
              <p className="text-[14px] leading-[20px] text-[#646464]">
                Anak sudah diobservasi
              </p>
            </Link>
            <Link
              href="/catatan?tab=anekdot"
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[4px] hover:border-[#4E61F6]/50 transition-colors"
            >
              <p className="text-[22px] font-bold leading-[30px] text-[#0E0E0E]">
                {anekdotCount}
              </p>
              <p className="text-[14px] leading-[20px] text-[#646464]">
                Catatan anekdot baru
              </p>
            </Link>
          </div>
        </section>

        {/* Kegiatan Hari Ini */}
        <section className="flex flex-col gap-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
              Kegiatan hari ini
            </h2>
            <Link
              href="/kegiatan"
              className="text-[14px] font-semibold leading-[20px] text-[#4E61F6] hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          {displayKegiatan.length === 0 ? (
            <div className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[8px] items-start">
              <p className="text-[15px] font-semibold text-[#0E0E0E]">
                Belum ada kegiatan hari ini
              </p>
              <p className="text-[14px] text-[#646464]">
                Tambahkan kegiatan belajar untuk mulai mencatat observasi anak.
              </p>
              <Link
                href="/kegiatan/tambah"
                className="mt-[4px] inline-flex items-center justify-center h-[36px] px-[14px] rounded-[10px] bg-[#4E61F6] text-white text-[13px] font-semibold"
              >
                + Tambah Kegiatan
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-[12px]">
              {displayKegiatan.map((kegiatan) => (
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
                </Link>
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
