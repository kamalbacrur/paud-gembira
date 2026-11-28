"use client";

import { useEffect, useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import type { GuruCmsItem } from "@/lib/data/cmsStore";
import { fetchGuruCmsFromSupabase } from "@/lib/supabase/syncService";

export default function KepalaDataGuruPage() {
  const [guruList, setGuruList] = useState<GuruCmsItem[]>([]);
  const [remindedIds, setRemindedIds] = useState<number[]>([]);

  useEffect(() => {
    fetchGuruCmsFromSupabase()
      .then((rows) => setGuruList(rows))
      .catch(() => {});
  }, []);

  const handleRemind = (id: number) => {
    if (!remindedIds.includes(id)) {
      setRemindedIds((prev) => [...prev, id]);
    }
  };

  return (
    <DesktopShell
      role="kepala"
      title="Data Guru & Progres Pengumpulan"
      subtitle="Pantau kelengkapan observasi dan pengajuan rapor dari setiap wali kelas."
    >
      <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
              <th className="py-[12px] px-[20px]">Nama Guru</th>
              <th className="py-[12px] px-[16px]">Kelas</th>
              <th className="py-[12px] px-[16px]">Observasi Minggu Ini</th>
              <th className="py-[12px] px-[16px]">Rapor Diajukan</th>
              <th className="py-[12px] px-[20px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
            {guruList.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-[40px] px-[20px] text-center text-[#6B7085]">
                  Belum ada data guru tersinkron. Pastikan Operator sudah menambahkan guru.
                </td>
              </tr>
            ) : guruList.map((guru) => {
              const reminded = remindedIds.includes(guru.id);
              return (
                <tr key={guru.id} className="hover:bg-[#F7F8FA]/60">
                  <td className="py-[14px] px-[20px]">
                    <p className="font-semibold text-[#1E2235]">{guru.nama}</p>
                    <p className="text-[12px] text-[#6B7085]">{guru.email}</p>
                  </td>
                  <td className="py-[14px] px-[16px] text-[#1E2235] font-medium">
                    {guru.kelas}
                  </td>
                  <td className="py-[14px] px-[16px] text-[#646464]">
                    {guru.progresObservasi}
                  </td>
                  <td className="py-[14px] px-[16px] font-semibold text-[#4E61F6]">
                    {guru.raporDiajukan}/{guru.totalAnak} rapor
                  </td>
                  <td className="py-[14px] px-[20px] text-right">
                    {reminded ? (
                      <span className="inline-flex items-center gap-[6px] text-[13px] font-semibold text-[#2B8A44]">
                        <CheckCircle2 className="size-[16px]" />
                        Pengingat terkirim
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRemind(guru.id)}
                        className="h-[34px] px-[12px] rounded-[8px] border border-[#4E61F6] text-[13px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[6px] cursor-pointer"
                      >
                        <BellRing className="size-[14px]" />
                        <span>Kirim Pengingat</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </DesktopShell>
  );
}
