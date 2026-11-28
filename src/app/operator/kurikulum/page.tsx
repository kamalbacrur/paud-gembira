"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert } from "@/components/ui/Alert";
import type { IndikatorItem } from "@/lib/data/guruStore";
import type { PeriodeCmsItem, TemplatNarasiItem } from "@/lib/data/cmsStore";
import {
  fetchKurikulumCmsFromSupabase,
  updateTemplatNarasiInSupabase,
} from "@/lib/supabase/syncService";

export default function OperatorKurikulumPage() {
  const [tab, setTab] = useState<"periode" | "indikator" | "templat">("templat");
  const [periodeList, setPeriodeList] = useState<PeriodeCmsItem[]>([]);
  const [indikatorList, setIndikatorList] = useState<IndikatorItem[]>([]);
  const [templatList, setTemplatList] = useState<TemplatNarasiItem[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftKalimat, setDraftKalimat] = useState("");
  const [templatError, setTemplatError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchKurikulumCmsFromSupabase()
      .then((res) => {
        setPeriodeList(res.periodeList);
        setIndikatorList(res.indikatorList);
        setTemplatList(res.templatList);
      })
      .catch(() => {});
  }, []);

  // Layar 8.19 & 8.20 Penanda templat tidak dikenali
  const handleSaveTemplat = async (id: number) => {
    setTemplatError(null);
    setSavedNotice(null);

    const placeholders = draftKalimat.match(/\{[^}]+\}/g) ?? [];
    const invalid = placeholders.filter((p) => p !== "{nama_anak}");
    if (invalid.length > 0) {
      setTemplatError(
        `Penanda ${invalid.join(", ")} tidak dikenali. Gunakan hanya penanda {nama_anak}.`
      );
      return;
    }

    const ok = await updateTemplatNarasiInSupabase(id, draftKalimat.trim());
    setTemplatList((prev) =>
      prev.map((t) => (t.id === id ? { ...t, kalimat: draftKalimat.trim() } : t))
    );
    setEditingId(null);
    setSavedNotice(
      ok
        ? "Templat narasi berhasil diperbarui di Supabase."
        : "Templat narasi diperbarui."
    );
  };

  return (
    <DesktopShell
      role="operator"
      title="Kurikulum, Periode & Templat Narasi"
      subtitle="Atur semester aktif, daftar indikator penilaian, dan templat kalimat otomatis rapor."
    >
      <div className="flex flex-col gap-[16px]">
        <div className="inline-flex gap-[8px]">
          {(
            [
              { id: "periode", label: "Periode Penilaian" },
              { id: "indikator", label: "Aspek & Indikator" },
              { id: "templat", label: "Templat Narasi" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-[40px] px-[16px] rounded-[12px] text-[14px] font-semibold cursor-pointer ${
                tab === t.id
                  ? "bg-[#4E61F6] text-white"
                  : "bg-white border border-[#E6E8EE] text-[#646464]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "periode" ? (
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                  <th className="py-[12px] px-[20px]">Tahun Ajaran</th>
                  <th className="py-[12px] px-[16px]">Semester</th>
                  <th className="py-[12px] px-[16px]">Rentang Tanggal</th>
                  <th className="py-[12px] px-[20px]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                {periodeList.map((p) => (
                  <tr key={p.id}>
                    <td className="py-[14px] px-[20px] font-semibold text-[#1E2235]">
                      {p.tahunAjaran}
                    </td>
                    <td className="py-[14px] px-[16px]">Semester {p.semester}</td>
                    <td className="py-[14px] px-[16px] text-[#646464]">
                      {p.tanggalMulai} s.d. {p.tanggalSelesai}
                    </td>
                    <td className="py-[14px] px-[20px]">
                      <span
                        className={`h-[26px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
                          p.status === "aktif"
                            ? "bg-[#E7F6EE] text-[#2B8A44]"
                            : "bg-[#F7F8FA] text-[#6B7085]"
                        }`}
                      >
                        {p.status === "aktif" ? "Aktif" : "Selesai"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        {tab === "indikator" ? (
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] divide-y divide-[#E6E8EE]">
            {indikatorList.map((ind) => (
              <div
                key={ind.id}
                className="px-[20px] py-[14px] flex items-center justify-between gap-[12px]"
              >
                <div>
                  <p className="text-[14px] font-semibold text-[#1E2235]">
                    {ind.label}
                  </p>
                  <p className="text-[12px] text-[#6B7085]">Kode: {ind.kode}</p>
                </div>
                <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                  {ind.aspek}
                </span>
              </div>
            ))}
          </section>
        ) : null}

        {tab === "templat" ? (
          <div className="flex flex-col gap-[14px]">
            {templatError ? (
              <Alert
                title="Penanda templat tidak dikenali"
                description={templatError}
              />
            ) : null}
            {savedNotice ? (
              <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] px-[14px] py-[10px] flex items-center gap-[8px] text-[14px] font-semibold text-[#131927]">
                <CheckCircle2 className="size-[18px] text-[#2B8A44]" />
                <span>{savedNotice}</span>
              </div>
            ) : null}

            {templatList.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <section
                  key={item.id}
                  className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] flex flex-col gap-[10px]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-[10px]">
                      <h3 className="text-[15px] font-semibold text-[#1E2235]">
                        {item.aspek}
                      </h3>
                      <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                        {item.capaian}
                      </span>
                    </div>
                    {!isEditing ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setDraftKalimat(item.kalimat);
                          setTemplatError(null);
                        }}
                        className="text-[13px] font-semibold text-[#4E61F6] hover:underline cursor-pointer"
                      >
                        Ubah Templat
                      </button>
                    ) : null}
                  </div>

                  {isEditing ? (
                    <div className="flex flex-col gap-[10px]">
                      <textarea
                        rows={3}
                        value={draftKalimat}
                        onChange={(e) => setDraftKalimat(e.target.value)}
                        className="w-full rounded-[10px] border-[1.5px] border-[#4E61F6] p-[12px] text-[14px] text-[#1E2235] focus:outline-none"
                      />
                      <div className="flex items-center justify-between">
                        <p className="text-[12px] text-[#6B7085]">
                          Gunakan penanda <code>{"{nama_anak}"}</code> untuk nama siswa otomatis.
                        </p>
                        <div className="flex gap-[8px]">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="h-[34px] px-[12px] rounded-[8px] border border-[#E5E7EA] text-[13px] font-semibold text-[#646464] cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveTemplat(item.id)}
                            className="h-[34px] px-[14px] rounded-[8px] bg-[#4E61F6] text-[13px] font-semibold text-white cursor-pointer"
                          >
                            Simpan
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[14px] leading-[22px] text-[#646464]">
                      {item.kalimat}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        ) : null}
      </div>
    </DesktopShell>
  );
}
