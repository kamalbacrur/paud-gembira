"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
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

      <div className="flex-1 overflow-y-auto px-5 pt-1 pb-6 flex flex-col gap-3.5">
        {searchOpen ? (
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama anak..."
            leftIcon={<Search className="size-4.5 text-[#9EA2AE]" />}
          />
        ) : null}

        {/* Tab Semester 1 | Semester 2 */}
        <div className="inline-flex gap-2">
          {(
            [
              { id: "1", label: "Semester 1" },
              { id: "2", label: "Semester 2" },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="default"
              variant={semester === tab.id ? "default" : "outline"}
              onClick={() => setSemester(tab.id)}
              className="px-4.5 rounded-[12px]"
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {/* Kartu Progres Rapor Kelas berbasis Card & Progress shadcn/ui */}
        <Card className="rounded-[16px] p-4 gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-foreground">
              Progres rapor {kelasLabel}
            </h2>
            <span className="text-[16px] font-bold leading-[24px] text-primary">
              {selesaiCount}/{totalCount}
            </span>
          </div>
          <Progress value={Math.max(progressPercent, selesaiCount > 0 ? 10 : 0)} />
          <p className="text-[14px] leading-[20px] text-[#646464]">
            Batas pengumpulan: {deadlineLabel}
          </p>
        </Card>

        {/* Daftar Rapor per Anak */}
        {visibleList.length === 0 ? (
          <Card className="rounded-[16px] px-5 py-9 text-center items-center gap-2">
            <p className="text-[16px] font-semibold text-[#1E2235]">
              Belum ada rapor di Semester {semester}
            </p>
            <p className="text-[14px] text-muted-foreground">
              Rapor Semester 2 akan dibuka setelah periode penilaian aktif.
            </p>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {visibleList.map((item) => {
              const anak = getAnak(item.anakId);
              const badge = STATUS_BADGE[item.status];
              return (
                <Card
                  key={item.anakId}
                  className="p-0 gap-0 rounded-[16px] hover:border-primary/50 transition-colors"
                >
                  <Link
                    href={`/rapor/${item.anakId}`}
                    className="p-4 flex items-center gap-3"
                  >
                    <Avatar className="size-10 shrink-0">
                      <AvatarFallback className="bg-primary text-primary-foreground text-[15px] font-semibold">
                        {anak.inisial}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <p className="text-[16px] font-semibold leading-[24px] text-foreground truncate">
                        {anak.nama}
                      </p>
                      <p className="text-[13px] leading-[18px] text-[#646464] line-clamp-2">
                        {getSubtitle(item)}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`rounded-[8px] h-7 px-2.5 border-0 ${badge.className}`}
                    >
                      {badge.label}
                    </Badge>
                  </Link>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <BottomNav />
    </MobileShell>
  );
}
