"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, SlidersHorizontal } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  ASPEK_LIST,
  findAnakById,
  loadAnakList,
  loadAnekdotList,
  loadIndikatorList,
  loadKaryaList,
  loadObservasiList,
  type AnakItem,
  type CapaianCode,
} from "@/lib/data/guruStore";
import { hydrateGuruDataFromSupabase } from "@/lib/supabase/syncService";

const CAPAIAN_SCORE: Record<CapaianCode, number> = {
  BB: 25,
  MB: 55,
  BSH: 80,
  BSB: 96,
};

export default function RekapitulasiPage() {
  const [semester, setSemester] = useState<"1" | "2">("1");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedPeriode, setSelectedPeriode] = useState<
    "minggu" | "bulan" | "semester"
  >("semester");
  const [selectedAspek, setSelectedAspek] = useState<string[]>(() => [
    ...ASPEK_LIST,
  ]);

  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [selectedAnakId, setSelectedAnakId] = useState<number>(
    () => loadAnakList()[0]?.id ?? 0
  );
  const [obsList, setObsList] = useState(() => loadObservasiList());
  const [ankList, setAnkList] = useState(() => loadAnekdotList());
  const [kryList, setKryList] = useState(() => loadKaryaList());
  const [indList, setIndList] = useState(() => loadIndikatorList());

  useEffect(() => {
    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const freshAnak = loadAnakList();
          setAnakList(freshAnak);
          setSelectedAnakId((prev) =>
            prev && freshAnak.some((a) => a.id === prev)
              ? prev
              : (freshAnak[0]?.id ?? 0)
          );
          setObsList(loadObservasiList());
          setAnkList(loadAnekdotList());
          setKryList(loadKaryaList());
          setIndList(loadIndikatorList());
        }
      })
      .catch(() => {});
  }, []);

  const anak = findAnakById(selectedAnakId || undefined);

  const studentObs = selectedAnakId
    ? obsList.filter((o) => o.anakId === selectedAnakId)
    : obsList;
  const studentAnk = selectedAnakId
    ? ankList.filter((a) => a.anakId === selectedAnakId)
    : ankList;
  const studentKry = selectedAnakId
    ? kryList.filter((k) => k.anakId === selectedAnakId)
    : kryList;

  const aspekRekap = ASPEK_LIST.filter((nama) =>
    selectedAspek.includes(nama)
  ).map((nama) => {
    const matchingObs = studentObs.find((o) => {
      const ind = indList.find((i) => i.id === o.indikatorId);
      return ind?.aspek.toLowerCase() === nama.toLowerCase();
    });
    const capaian: CapaianCode | "-" = matchingObs?.capaian ?? "-";
    const persen = matchingObs ? CAPAIAN_SCORE[matchingObs.capaian] : 0;
    return { nama, capaian, persen };
  });

  const toggleAspek = (nama: string) => {
    setSelectedAspek((prev) =>
      prev.includes(nama) ? prev.filter((item) => item !== nama) : [...prev, nama]
    );
  };

  const hasAnyData =
    studentObs.length + studentAnk.length + studentKry.length > 0;

  return (
    <MobileShell>
      {/* Header 3.5 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
        <Link
          href="/catatan"
          aria-label="Kembali"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 hover:bg-[#F7F8FA]"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
            Rekapitulasi
          </h1>
          <p className="text-[14px] leading-[20px] text-[#646464] truncate">
            {anak.nama} · {anak.kelas}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          aria-label="Filter rekapitulasi"
          className="size-[36px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center text-[#1E2235] cursor-pointer"
        >
          <SlidersHorizontal className="size-[18px]" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-1.5 pb-7 flex flex-col gap-4">
        {anakList.length > 1 ? (
          <NativeSelect
            value={selectedAnakId}
            onChange={(e) => setSelectedAnakId(Number(e.target.value))}
          >
            {anakList.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nama} ({a.kelas})
              </option>
            ))}
          </NativeSelect>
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

        {/* Layar 3.6 Belum ada data di periode ini */}
        {semester === "2" || !hasAnyData ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-3.5 py-10">
            <div className="size-24 rounded-full bg-secondary flex items-center justify-center">
              <BarChart3 className="size-[42px] text-primary" />
            </div>
            <h2 className="text-[20px] font-bold leading-[28px] text-[#1E2235]">
              Belum ada data di Semester {semester}
            </h2>
            <p className="text-[14px] leading-[22px] text-[#646464] max-w-[300px]">
              Rekapitulasi akan muncul otomatis setelah ada observasi, catatan
              anekdot, atau hasil karya yang tercatat di database.
            </p>
            <div className="w-full pt-1.5">
              <Button asChild fullWidth>
                <Link href="/observasi/catat">Catat Observasi Sekarang</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* 3 Kartu Statistik Live */}
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { angka: studentObs.length, label: "Observasi" },
                { angka: studentAnk.length, label: "Anekdot" },
                { angka: studentKry.length, label: "Karya" },
              ].map((stat) => (
                <Card key={stat.label} className="rounded-[16px] p-3.5 gap-0.5">
                  <p className="text-[22px] font-bold leading-[30px] text-foreground">
                    {stat.angka}
                  </p>
                  <p className="text-[12px] leading-[16px] text-[#646464]">
                    {stat.label}
                  </p>
                </Card>
              ))}
            </div>

            <h2 className="text-[16px] font-semibold leading-[24px] text-foreground">
              Capaian per aspek
            </h2>

            {/* Kartu Capaian per Aspek berbasis Card & Progress shadcn/ui */}
            <Card className="rounded-[16px] p-4 gap-4">
              {aspekRekap.map((aspek) => (
                <div key={aspek.nama} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-medium leading-[20px] text-[#1E2235]">
                      {aspek.nama}
                    </span>
                    <Badge variant="secondary" className="rounded-[8px]">
                      {aspek.capaian}
                    </Badge>
                  </div>
                  <Progress value={aspek.persen} />
                </div>
              ))}
            </Card>

            {anak.id > 0 ? (
              <Button asChild fullWidth className="mt-1">
                <Link href={`/rapor/${anak.id}`}>
                  Susun Draf Rapor {anak.nama.split(" ")[0]}
                </Link>
              </Button>
            ) : null}
          </>
        )}
      </div>

      {/* Bottom Sheet Filter Rekapitulasi berbasis Sheet shadcn/ui */}
      <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent side="bottom" className="px-5 pt-3 pb-7 gap-3.5">
          <div className="flex justify-center">
            <div className="h-1 w-10 rounded-full bg-border" />
          </div>

          <SheetHeader className="text-left">
            <SheetTitle>Filter rekapitulasi</SheetTitle>
          </SheetHeader>

          <div className="flex flex-col gap-2.5">
            <p className="text-[14px] font-semibold text-[#1E2235]">Periode</p>
            {(
              [
                { id: "minggu", label: "Minggu ini" },
                { id: "bulan", label: "Bulan ini" },
                { id: "semester", label: "Semester 1 (Jul–Des 2026)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedPeriode(opt.id)}
                className="flex items-center gap-2.5 text-left cursor-pointer"
              >
                <span className="size-[22px] rounded-full border-[1.5px] border-primary flex items-center justify-center">
                  {selectedPeriode === opt.id ? (
                    <span className="size-[11px] rounded-full bg-primary" />
                  ) : null}
                </span>
                <span className="text-[14px] text-[#1E2235]">{opt.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Aspek perkembangan
            </p>
            {ASPEK_LIST.map((nama) => {
              const checked = selectedAspek.includes(nama);
              return (
                <label
                  key={nama}
                  className="flex items-center gap-2.5 text-left cursor-pointer select-none"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggleAspek(nama)}
                  />
                  <span className="text-[14px] text-[#1E2235]">{nama}</span>
                </label>
              );
            })}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => {
                setSelectedPeriode("semester");
                setSelectedAspek([...ASPEK_LIST]);
              }}
              className="flex-1"
            >
              Atur Ulang
            </Button>
            <Button
              type="button"
              size="default"
              onClick={() => setFilterOpen(false)}
              className="flex-1"
            >
              Terapkan
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </MobileShell>
  );
}
