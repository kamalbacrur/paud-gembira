"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Check, SlidersHorizontal } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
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

      <div className="flex-1 overflow-y-auto px-[20px] pt-[6px] pb-[28px] flex flex-col gap-[16px]">
        {anakList.length > 1 ? (
          <select
            value={selectedAnakId}
            onChange={(e) => setSelectedAnakId(Number(e.target.value))}
            className="h-[42px] px-[12px] rounded-[12px] border border-[#E6E8EE] bg-white text-[14px] font-medium text-[#1E2235]"
          >
            {anakList.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nama} ({a.kelas})
              </option>
            ))}
          </select>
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

        {/* Layar 3.6 Belum ada data di periode ini */}
        {semester === "2" || !hasAnyData ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-[14px] py-[40px]">
            <div className="size-[96px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
              <BarChart3 className="size-[42px] text-[#4E61F6]" />
            </div>
            <h2 className="text-[20px] font-bold leading-[28px] text-[#1E2235]">
              Belum ada data di Semester {semester}
            </h2>
            <p className="text-[14px] leading-[22px] text-[#646464] max-w-[300px]">
              Rekapitulasi akan muncul otomatis setelah ada observasi, catatan
              anekdot, atau hasil karya yang tercatat di database.
            </p>
            <div className="w-full pt-[6px]">
              <Link href="/observasi/catat" className="block w-full">
                <Button type="button">Catat Observasi Sekarang</Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* 3 Kartu Statistik Live */}
            <div className="grid grid-cols-3 gap-[10px]">
              {[
                { angka: studentObs.length, label: "Observasi" },
                { angka: studentAnk.length, label: "Anekdot" },
                { angka: studentKry.length, label: "Karya" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white border border-[#E6E8EE] rounded-[16px] p-[14px] flex flex-col gap-[2px]"
                >
                  <p className="text-[22px] font-bold leading-[30px] text-[#0E0E0E]">
                    {stat.angka}
                  </p>
                  <p className="text-[12px] leading-[16px] text-[#646464]">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
              Capaian per aspek
            </h2>

            {/* Kartu Capaian per Aspek */}
            <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[16px]">
              {aspekRekap.map((aspek) => (
                <div key={aspek.nama} className="flex flex-col gap-[8px]">
                  <div className="flex items-center justify-between gap-[8px]">
                    <span className="text-[14px] font-medium leading-[20px] text-[#1E2235]">
                      {aspek.nama}
                    </span>
                    <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                      {aspek.capaian}
                    </span>
                  </div>
                  <div className="w-full h-[8px] rounded-[8px] bg-[#EDEFFE] overflow-hidden">
                    <div
                      className="h-full bg-[#4E61F6] rounded-[8px]"
                      style={{ width: `${aspek.persen}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>

            {anak.id > 0 ? (
              <Link href={`/rapor/${anak.id}`} className="block w-full pt-[4px]">
                <Button type="button">
                  Susun Draf Rapor {anak.nama.split(" ")[0]}
                </Button>
              </Link>
            ) : null}
          </>
        )}
      </div>

      {/* Bottom Sheet Filter Rekapitulasi */}
      {filterOpen ? (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end bg-[rgba(14,16,32,0.45)]"
          onClick={() => setFilterOpen(false)}
        >
          <div
            className="w-full rounded-t-[24px] bg-white px-[20px] pt-[12px] pb-[28px] flex flex-col gap-[14px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center">
              <div className="h-[4px] w-[40px] rounded-[2px] bg-[#E6E8EE]" />
            </div>

            <h3 className="text-[18px] font-semibold text-[#1E2235]">
              Filter rekapitulasi
            </h3>

            <div className="flex flex-col gap-[10px]">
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
                  className="flex items-center gap-[10px] text-left cursor-pointer"
                >
                  <span className="size-[22px] rounded-full border-[1.5px] border-[#4E61F6] flex items-center justify-center">
                    {selectedPeriode === opt.id ? (
                      <span className="size-[11px] rounded-full bg-[#4E61F6]" />
                    ) : null}
                  </span>
                  <span className="text-[14px] text-[#1E2235]">{opt.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-[10px]">
              <p className="text-[14px] font-semibold text-[#1E2235]">
                Aspek perkembangan
              </p>
              {ASPEK_LIST.map((nama) => {
                const checked = selectedAspek.includes(nama);
                return (
                  <button
                    key={nama}
                    type="button"
                    onClick={() => toggleAspek(nama)}
                    className="flex items-center gap-[10px] text-left cursor-pointer"
                  >
                    <span
                      className={`size-[22px] rounded-[6px] flex items-center justify-center ${
                        checked
                          ? "bg-[#4E61F6] text-white"
                          : "border-[1.5px] border-[#E5E7EA]"
                      }`}
                    >
                      {checked ? (
                        <Check className="size-[14px] stroke-[2.5]" />
                      ) : null}
                    </span>
                    <span className="text-[14px] text-[#1E2235]">{nama}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-[12px] pt-[4px]">
              <button
                type="button"
                onClick={() => {
                  setSelectedPeriode("semester");
                  setSelectedAspek([...ASPEK_LIST]);
                }}
                className="flex-1 h-[40px] rounded-[12px] border-[1.5px] border-[#E5E7EA] text-[14px] font-semibold text-[#131927] cursor-pointer"
              >
                Atur Ulang
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </MobileShell>
  );
}
