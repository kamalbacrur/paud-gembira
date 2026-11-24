"use client";

import { useState } from "react";
import { DesktopShell } from "@/components/desktop/DesktopShell";

const ASPEK_KELAS = [
  { aspek: "Nilai Agama & Budi Pekerti", bshCount: 20, total: 24 },
  { aspek: "Fisik-Motorik", bshCount: 18, total: 24 },
  { aspek: "Kognitif", bshCount: 19, total: 24 },
  { aspek: "Bahasa", bshCount: 15, total: 24 },
  { aspek: "Sosial-Emosional", bshCount: 21, total: 24 },
  { aspek: "Seni", bshCount: 17, total: 24 },
];

export default function KepalaRekapitulasiPage() {
  const [semester, setSemester] = useState<"1" | "2">("1");
  const [kelas, setKelas] = useState("Kelas A");

  return (
    <DesktopShell
      role="kepala"
      title="Rekapitulasi Perkembangan"
      subtitle="Ringkasan capaian perkembangan anak lintas kelas per periode penilaian."
    >
      <div className="flex flex-col gap-[20px]">
        <div className="flex flex-wrap items-center justify-between gap-[12px]">
          <div className="inline-flex gap-[8px]">
            {(["1", "2"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSemester(s)}
                className={`h-[40px] px-[16px] rounded-[12px] text-[14px] font-semibold cursor-pointer ${
                  semester === s
                    ? "bg-[#4E61F6] text-white"
                    : "bg-white border border-[#E6E8EE] text-[#646464]"
                }`}
              >
                Semester {s}
              </button>
            ))}
          </div>

          <select
            value={kelas}
            onChange={(e) => setKelas(e.target.value)}
            className="h-[40px] px-[14px] rounded-[12px] border border-[#E6E8EE] bg-white text-[14px] font-semibold text-[#1E2235]"
          >
            <option value="Kelas A">Kelas A · 24 anak</option>
            <option value="Kelas B">Kelas B · 22 anak</option>
            <option value="Kelas C">Kelas C · 20 anak</option>
          </select>
        </div>

        {/* Layar 7.13 Belum ada data di periode ini */}
        {semester === "2" ? (
          <div className="bg-white border border-[#E6E8EE] rounded-[16px] py-[64px] px-[24px] text-center flex flex-col items-center gap-[10px]">
            <h2 className="text-[18px] font-bold text-[#1E2235]">
              Belum ada data di Semester 2
            </h2>
            <p className="text-[14px] text-[#6B7085] max-w-[420px]">
              Rekapitulasi perkembangan {kelas} akan muncul otomatis setelah wali kelas
              mulai mencatat observasi dan anekdot pada Semester 2.
            </p>
          </div>
        ) : (
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] flex flex-col gap-[18px]">
            <h2 className="text-[16px] font-semibold text-[#1E2235]">
              Capaian BSH/BSB per Aspek · {kelas}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[20px]">
              {ASPEK_KELAS.map((item) => {
                const pct = Math.round((item.bshCount / item.total) * 100);
                return (
                  <div key={item.aspek} className="flex flex-col gap-[8px]">
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="font-medium text-[#1E2235]">{item.aspek}</span>
                      <span className="font-semibold text-[#4E61F6]">
                        {item.bshCount}/{item.total} anak ({pct}%)
                      </span>
                    </div>
                    <div className="h-[10px] rounded-[8px] bg-[#EDEFFE] overflow-hidden">
                      <div
                        className="h-full bg-[#4E61F6] rounded-[8px]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </DesktopShell>
  );
}
