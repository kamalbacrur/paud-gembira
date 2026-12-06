"use client";

import { useEffect, useState } from "react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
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
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:inline-flex gap-2 w-full sm:w-auto">
            {(["1", "2"] as const).map((s) => (
              <Button
                key={s}
                type="button"
                size="default"
                variant={semester === s ? "default" : "outline"}
                onClick={() => setSemester(s)}
              >
                Semester {s}
              </Button>
            ))}
          </div>

          <div className="w-full sm:w-[220px]">
            <NativeSelect
              value={kelas}
              onChange={(e) => setKelas(e.target.value)}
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
            </NativeSelect>
          </div>
        </div>

        {!hasPeriodeData || currentAspek.length === 0 ? (
          <Card className="rounded-[16px] py-16 px-6 text-center items-center gap-2.5">
            <h2 className="text-[18px] font-bold text-[#1E2235]">
              Belum ada observasi tercatat di Semester {semester}
            </h2>
            <p className="text-[14px] text-muted-foreground max-w-[440px]">
              Rekapitulasi perkembangan {kelas} untuk Semester {semester} akan
              terisi otomatis setelah guru mengajar mencatat kegiatan dan observasi
              harian pada semester ini.
            </p>
          </Card>
        ) : (
          <Card className="rounded-[16px] p-4 sm:p-6 gap-4.5">
            <h2 className="text-[15px] sm:text-[16px] font-semibold text-[#1E2235]">
              Capaian BSH/BSB per Aspek · {kelas} (Semester {semester})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {currentAspek.map((item) => {
                const pct =
                  item.total > 0
                    ? Math.round((item.bshCount / item.total) * 100)
                    : 0;
                return (
                  <div key={item.aspek} className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2 text-[13.5px] sm:text-[14px]">
                      <span className="font-medium text-[#1E2235]">{item.aspek}</span>
                      <span className="font-semibold text-primary shrink-0">
                        {item.bshCount}/{item.total} anak ({pct}%)
                      </span>
                    </div>
                    <Progress value={pct} className="h-2.5" />
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>
    </DesktopShell>
  );
}
