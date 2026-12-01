"use client";

import { useEffect, useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import type { GuruCmsItem } from "@/lib/data/cmsStore";
import { fetchGuruCmsFromSupabase } from "@/lib/supabase/syncService";
import { getWibTime } from "@/lib/utils/wibDate";

const REMINDER_STORAGE_KEY = "pg_kepala_guru_reminders_v1";

export default function KepalaDataGuruPage() {
  const [guruList, setGuruList] = useState<GuruCmsItem[]>([]);
  const [remindedMap, setRemindedMap] = useState<Record<number, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<number, string>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    fetchGuruCmsFromSupabase()
      .then((rows) => setGuruList(rows))
      .catch(() => {});
  }, []);

  const handleRemind = (guru: GuruCmsItem) => {
    const timeStr = getWibTime(new Date()) || "Baru saja";
    const next = { ...remindedMap, [guru.id]: `${timeStr} WIB` };
    setRemindedMap(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
    }
  };

  return (
    <DesktopShell
      role="kepala"
      title="Data Guru & Progres Pengumpulan"
      subtitle="Pantau kelengkapan observasi, kelas mengajar, status akun, dan pengajuan rapor setiap guru."
    >
      <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
              <th className="py-[12px] px-[20px]">Nama Guru</th>
              <th className="py-[12px] px-[16px]">Guru Mengajar (Kelas)</th>
              <th className="py-[12px] px-[16px]">Status Akun</th>
              <th className="py-[12px] px-[16px]">Progres Observasi Kelas</th>
              <th className="py-[12px] px-[16px]">Rapor Diajukan</th>
              <th className="py-[12px] px-[20px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
            {guruList.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-[40px] px-[20px] text-center text-[#6B7085]"
                >
                  Belum ada data guru tersinkron. Pastikan Operator sudah menambahkan guru.
                </td>
              </tr>
            ) : (
              guruList.map((guru) => {
                const remindedAt = remindedMap[guru.id];
                return (
                  <tr key={guru.id} className="hover:bg-[#F7F8FA]/60">
                    <td className="py-[14px] px-[20px]">
                      <p className="font-semibold text-[#1E2235]">{guru.nama}</p>
                      <p className="text-[12px] text-[#6B7085]">{guru.email}</p>
                    </td>
                    <td className="py-[14px] px-[16px]">
                      {guru.kelasNames.length === 0 ? (
                        <span className="text-[13px] text-[#6B7085]">
                          Belum ditentukan
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-[6px]">
                          {guru.kelasNames.map((namaKls) => (
                            <span
                              key={namaKls}
                              className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center"
                            >
                              {namaKls}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-[14px] px-[16px]">
                      <span
                        className={`h-[24px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
                          guru.statusAktif
                            ? "bg-[#E7F6EE] text-[#2B8A44]"
                            : "bg-[#FDECEC] text-[#EE443F]"
                        }`}
                      >
                        {guru.statusAktif ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="py-[14px] px-[16px] text-[#646464]">
                      {guru.progresObservasi}
                    </td>
                    <td className="py-[14px] px-[16px] font-semibold text-[#4E61F6]">
                      {guru.raporDiajukan}/{guru.totalAnak} rapor
                    </td>
                    <td className="py-[14px] px-[20px] text-right">
                      {remindedAt ? (
                        <span className="inline-flex items-center gap-[6px] text-[12px] font-semibold text-[#2B8A44]">
                          <CheckCircle2 className="size-[15px]" />
                          Terkirim ({remindedAt})
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!guru.statusAktif}
                          onClick={() => handleRemind(guru)}
                          className="h-[34px] px-[12px] rounded-[8px] border border-[#4E61F6] text-[13px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] disabled:opacity-40 inline-flex items-center gap-[6px] cursor-pointer"
                        >
                          <BellRing className="size-[14px]" />
                          <span>Kirim Pengingat</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>
    </DesktopShell>
  );
}
