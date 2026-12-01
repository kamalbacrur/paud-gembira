"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import {
  loadAnakList,
  loadRaporList,
  type AnakItem,
  type RaporItem,
  type RaporStatus,
} from "@/lib/data/guruStore";
import {
  fetchActivePeriodeFromSupabase,
  hydrateGuruDataFromSupabase,
} from "@/lib/supabase/syncService";
import {
  loadActiveUserProfile,
  refreshActiveUserProfileFromSupabase,
} from "@/lib/auth/sessionProfile";
import { formatIsoDateToId } from "@/lib/utils/wibDate";

const STATUS_BADGE: Record<
  RaporStatus,
  { label: string; className: string }
> = {
  siap_disusun: {
    label: "Siap disusun",
    className: "bg-[#EEF0FE] text-[#4E61F6]",
  },
  data_kurang: {
    label: "Data kurang",
    className: "bg-[#FFF7E6] text-[#CC8800] border border-[#FFAA00]/40",
  },
  draf: {
    label: "Draf",
    className: "bg-[#E6F4FF] text-[#0095FF]",
  },
  revisi: {
    label: "Perlu revisi",
    className: "bg-[#FDECEC] text-[#EE443F]",
  },
  diajukan: {
    label: "Diajukan",
    className: "bg-[#EEF0FE] text-[#4E61F6]",
  },
  disetujui: {
    label: "Disetujui",
    className: "bg-[#E7F6EE] text-[#2B8A44]",
  },
};

export default function RaporPage() {
  const [semester, setSemester] = useState<"1" | "2">("1");
  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [raporList, setRaporList] = useState<RaporItem[]>(() => loadRaporList());
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [kelasLabel, setKelasLabel] = useState(
    () => loadActiveUserProfile("guru").kelas
  );
  const [deadlineLabel, setDeadlineLabel] = useState("20 Desember 2026");

  useEffect(() => {
    refreshActiveUserProfileFromSupabase()
      .then((fresh) => {
        if (fresh?.kelas) setKelasLabel(fresh.kelas);
      })
      .catch(() => {});

    fetchActivePeriodeFromSupabase()
      .then((per) => {
        if (per) {
          setSemester(per.semester);
          setDeadlineLabel(
            formatIsoDateToId(per.tanggalSelesai) || per.tanggalSelesai
          );
        }
      })
      .catch(() => {});

    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          setAnakList(loadAnakList());
          setRaporList(loadRaporList());
        }
      })
      .catch(() => {});
  }, []);

  const getAnak = (id: number): AnakItem =>
    anakList.find((a) => a.id === id) ?? {
      id,
      inisial: "AN",
      nama: `Anak #${id}`,
      kelas: "Kelas A",
      usia: "-",
    };

  const visibleList = raporList.filter((item) => {
    if (item.semester !== semester) return false;
    if (!searchQuery.trim()) return true;
    const anak = getAnak(item.anakId);
    return anak.nama.toLowerCase().includes(searchQuery.trim().toLowerCase());
  });

  const selesaiCount = raporList.filter(
    (r) =>
      r.semester === semester &&
      (r.status === "diajukan" || r.status === "disetujui" || r.status === "draf")
  ).length;
  const totalCount = visibleList.length;
  const progressPercent =
    totalCount > 0 ? Math.round((selesaiCount / totalCount) * 100) : 0;

  const getSubtitle = (item: RaporItem) => {
    if (item.status === "data_kurang") {
      return `${item.missingAspek.join(" & ")} belum ada data`;
    }
    if (item.status === "revisi") {
      return "Ada catatan revisi dari Kepala PAUD";
    }
    if (item.status === "draf") {
      return `Draf tersimpan · ${item.savedAtLabel}`;
    }
    if (item.status === "diajukan") {
      return "Menunggu tinjauan Kepala PAUD";
    }
    if (item.status === "disetujui") {
      return "Disetujui Kepala PAUD";
    }
    return `${item.observasiCount} observasi · ${item.anekdotCount} anekdot · ${item.karyaCount} karya`;
  };

  return (
    <MobileShell>
      {/* Header 4.1 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
        <h1 className="flex-1 text-[22px] font-bold leading-[30px] text-[#0E0E0E]">
          Rapor Naratif
        </h1>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((prev) => !prev);
            if (searchOpen) setSearchQuery("");
          }}
          aria-label="Cari anak"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 cursor-pointer"
        >
          {searchOpen ? (
            <X className="size-[18px] text-[#1E2235]" />
          ) : (
            <img src="/icons/search.svg" alt="" width={20} height={20} />
          )}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[24px] flex flex-col gap-[14px]">
        {searchOpen ? (
          <div className="flex items-center gap-[10px] rounded-[12px] border-[1.5px] border-[#E5E7EA] bg-white px-[12px] py-[10px]">
            <img src="/icons/search.svg" alt="" width={18} height={18} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama anak..."
              className="flex-1 text-[15px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
            />
          </div>
        ) : null}

        {/* Tab Semester 1 | Semester 2 */}
        <div className="inline-flex gap-[8px]">
          {(
            [
              { id: "1", label: "Semester 1" },
              { id: "2", label: "Semester 2" },
            ] as const
          ).map((tab) => {
            const active = semester === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSemester(tab.id)}
                className={`h-[40px] px-[18px] rounded-[12px] text-[14px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#4E61F6] text-white"
                    : "bg-white border border-[#E6E8EE] text-[#646464]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Kartu Progres Rapor Kelas */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[10px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
              Progres rapor {kelasLabel}
            </h2>
            <span className="text-[16px] font-bold leading-[24px] text-[#4E61F6]">
              {selesaiCount}/{totalCount}
            </span>
          </div>
          <div className="w-full h-[8px] rounded-[8px] bg-[#EDEFFE] overflow-hidden">
            <div
              className="h-full bg-[#4E61F6] rounded-[8px] transition-all"
              style={{ width: `${Math.max(progressPercent, 10)}%` }}
            />
          </div>
          <p className="text-[14px] leading-[20px] text-[#646464]">
            Batas pengumpulan: {deadlineLabel}
          </p>
        </section>

        {/* Daftar Rapor per Anak */}
        {visibleList.length === 0 ? (
          <div className="bg-white border border-[#E6E8EE] rounded-[16px] px-[20px] py-[36px] text-center flex flex-col items-center gap-[8px]">
            <p className="text-[16px] font-semibold text-[#1E2235]">
              Belum ada rapor di Semester {semester}
            </p>
            <p className="text-[14px] text-[#6B7085]">
              Rapor Semester 2 akan dibuka setelah periode penilaian aktif.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-[12px]">
            {visibleList.map((item) => {
              const anak = getAnak(item.anakId);
              const badge = STATUS_BADGE[item.status];
              return (
                <Link
                  key={item.anakId}
                  href={`/rapor/${item.anakId}`}
                  className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex items-center gap-[12px] hover:border-[#4E61F6]/50 transition-colors"
                >
                  <div className="size-[40px] rounded-full bg-[#4E61F6] text-white text-[16px] font-semibold flex items-center justify-center shrink-0">
                    {anak.inisial}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
                    <p className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E] truncate">
                      {anak.nama}
                    </p>
                    <p className="text-[13px] leading-[18px] text-[#646464] line-clamp-2">
                      {getSubtitle(item)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 h-[28px] px-[10px] rounded-[8px] text-[11px] font-semibold inline-flex items-center justify-center ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <BottomNav />
    </MobileShell>
  );
}
