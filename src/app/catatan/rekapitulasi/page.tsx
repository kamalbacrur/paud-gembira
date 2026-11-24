"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, Check, SlidersHorizontal } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
import {
  ANAK_KELAS_A,
  loadAnekdotList,
  loadKaryaList,
  loadObservasiList,
} from "@/lib/data/guruStore";

const ASPEK_REKAP = [
  { nama: "Nilai Agama & Budi Pekerti", capaian: "BSH", persen: 80 },
  { nama: "Fisik-Motorik", capaian: "BSH", persen: 75 },
  { nama: "Kognitif", capaian: "BSB", persen: 92 },
  { nama: "Bahasa", capaian: "BSH", persen: 78 },
  { nama: "Sosial-Emosional", capaian: "BSB", persen: 88 },
  { nama: "Seni", capaian: "MB", persen: 60 },
];

export default function RekapitulasiPage() {
  const [semester, setSemester] = useState<"1" | "2">("1");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedPeriode, setSelectedPeriode] = useState<
    "minggu" | "bulan" | "semester"
  >("semester");
  const [selectedAspek, setSelectedAspek] = useState<string[]>(
    ASPEK_REKAP.map((a) => a.nama)
  );

  const [counts] = useState(() => ({
    observasi: Math.max(loadObservasiList().length, 12),
    anekdot: Math.max(loadAnekdotList().length, 5),
    karya: Math.max(loadKaryaList().length, 3),
  }));

  const anak = ANAK_KELAS_A[0];
  const visibleAspek = ASPEK_REKAP.filter((a) => selectedAspek.includes(a.nama));

  const toggleAspek = (nama: string) => {
    setSelectedAspek((prev) =>
      prev.includes(nama) ? prev.filter((item) => item !== nama) : [...prev, nama]
    );
  };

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
          <p className="text-[14px] leading-[20px] text-[#646464]">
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

        {/* Layar 3.6 Belum ada data di periode ini (Semester 2) */}
        {semester === "2" ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-[14px] py-[40px]">
            <div className="size-[96px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
              <BarChart3 className="size-[42px] text-[#4E61F6]" />
            </div>
            <h2 className="text-[20px] font-bold leading-[28px] text-[#1E2235]">
              Belum ada data di Semester 2
            </h2>
            <p className="text-[14px] leading-[22px] text-[#646464] max-w-[300px]">
              Rekapitulasi akan muncul setelah ada observasi, catatan anekdot, atau
              hasil karya di periode ini.
            </p>
            <div className="w-full pt-[6px]">
              <Link href="/observasi/catat" className="block w-full">
                <Button type="button">Catat Observasi Sekarang</Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* 3 Kartu Statistik 3.5 & 3.17 */}
            <div className="grid grid-cols-3 gap-[10px]">
              {[
                { angka: counts.observasi, label: "Observasi" },
                { angka: counts.anekdot, label: "Anekdot" },
                { angka: counts.karya, label: "Karya" },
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
              {visibleAspek.map((aspek) => (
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

            <Link href="/rapor" className="block w-full pt-[4px]">
              <Button type="button">Susun Draf Rapor {anak.nama.split(" ")[0]}</Button>
            </Link>
          </>
        )}
      </div>

      {/* Layar 3.18 Bottom Sheet Filter Rekapitulasi */}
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
              {ASPEK_REKAP.slice(0, 4).map((aspek) => {
                const checked = selectedAspek.includes(aspek.nama);
                return (
                  <button
                    key={aspek.nama}
                    type="button"
                    onClick={() => toggleAspek(aspek.nama)}
                    className="flex items-center gap-[10px] text-left cursor-pointer"
                  >
                    <span
                      className={`size-[22px] rounded-[6px] flex items-center justify-center ${
                        checked
                          ? "bg-[#4E61F6] text-white"
                          : "border-[1.5px] border-[#E5E7EA]"
                      }`}
                    >
                      {checked ? <Check className="size-[14px] stroke-[2.5]" /> : null}
                    </span>
                    <span className="text-[14px] text-[#1E2235]">{aspek.nama}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-[12px] pt-[4px]">
              <button
                type="button"
                onClick={() => {
                  setSelectedPeriode("semester");
                  setSelectedAspek(ASPEK_REKAP.map((a) => a.nama));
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
