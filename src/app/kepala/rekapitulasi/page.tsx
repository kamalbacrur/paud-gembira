"use client";

import { useEffect, useState } from "react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import {
  fetchActivePeriodeFromSupabase,
  fetchKepalaRekapitulasiFromSupabase,
} from "@/lib/supabase/syncService";

export default function KepalaRekapitulasiPage() {
  const [semester, setSemester] = useState<"1" | "2">("1");
  const [kelas, setKelas] = useState("Kelas A");
  const [hasPeriodeData, setHasPeriodeData] = useState(false);
  const [kelasList, setKelasList] = useState<
    { namaKelas: string; jumlahAnak: number }[]
  >([]);
  const [summaryByKelas, setSummaryByKelas] = useState<
    Record<string, { aspek: string; bshCount: number; total: number }[]>
  >({});

  useEffect(() => {
    fetchActivePeriodeFromSupabase()
      .then((per) => {
        if (per) setSemester(per.semester);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchKepalaRekapitulasiFromSupabase(semester)
      .then((res) => {
        setKelasList(res.kelasList);
        setSummaryByKelas(res.aspekSummaryByKelas);
        setHasPeriodeData(res.hasPeriodeData);
        setKelas((prev) =>
          res.kelasList.some((k) => k.namaKelas === prev)
            ? prev
            : (res.kelasList[0]?.namaKelas ?? "Kelas A")
        );
      })
      .catch(() => {});
  }, [semester]);

  const currentAspek = summaryByKelas[kelas] ?? [];

  return (
    <DesktopShell
      role="kepala"
      title="Rekapitulasi Perkembangan"
      subtitle="Ringkasan capaian perkembangan anak lintas kelas berdasarkan periode semester di database."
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
            {kelasList.length === 0 ? (
              <option value="Kelas A">Kelas A · 0 anak</option>
            ) : (
              kelasList.map((k) => (
                <option key={k.namaKelas} value={k.namaKelas}>
                  {k.namaKelas} · {k.jumlahAnak} anak
                </option>
              ))
            )}
          </select>
        </div>

        {!hasPeriodeData || currentAspek.length === 0 ? (
          <div className="bg-white border border-[#E6E8EE] rounded-[16px] py-[64px] px-[24px] text-center flex flex-col items-center gap-[10px]">
            <h2 className="text-[18px] font-bold text-[#1E2235]">
              Belum ada observasi tercatat di Semester {semester}
            </h2>
            <p className="text-[14px] text-[#6B7085] max-w-[440px]">
              Rekapitulasi perkembangan {kelas} untuk Semester {semester} akan
              terisi otomatis setelah guru mengajar mencatat kegiatan dan observasi
              harian pada semester ini.
            </p>
          </div>
        ) : (
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] flex flex-col gap-[18px]">
            <h2 className="text-[16px] font-semibold text-[#1E2235]">
              Capaian BSH/BSB per Aspek · {kelas} (Semester {semester})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[20px]">
              {currentAspek.map((item) => {
                const pct =
                  item.total > 0
                    ? Math.round((item.bshCount / item.total) * 100)
                    : 0;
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
