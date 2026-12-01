"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, GraduationCap, ShieldCheck, Users } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert } from "@/components/ui/Alert";
import { fetchOperatorDashboardStats } from "@/lib/supabase/syncService";

export default function DasborOperatorPage() {
  const [stats, setStats] = useState<{
    totalAnak: number;
    totalGuru: number;
    totalKelas: number;
    periodeLabel: string;
    dbError?: string;
  }>({
    totalAnak: 0,
    totalGuru: 0,
    totalKelas: 0,
    periodeLabel: "Sem 1",
  });

  useEffect(() => {
    fetchOperatorDashboardStats()
      .then((res) => setStats(res))
      .catch(() => {});
  }, []);

  return (
    <DesktopShell
      role="operator"
      title="Dasbor Operator PAUD"
      subtitle="Kelola data master anak, guru, kelas, kurikulum, templat narasi, dan akun pengguna."
    >
      <div className="flex flex-col gap-[24px]">
        {stats.dbError ? (
          <Alert title="Izin Tabel Supabase Perlu Diaktifkan" description={stats.dbError} />
        ) : null}

        {/* 4 Kartu Statistik Live Supabase */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[16px]">
          {[
            { label: "Total Anak Terdaftar", value: stats.totalAnak, color: "text-[#4E61F6]" },
            { label: "Guru Aktif", value: stats.totalGuru, color: "text-[#1E2235]" },
            { label: "Kelas Aktif", value: stats.totalKelas, color: "text-[#2B8A44]" },
            { label: "Periode Aktif", value: stats.periodeLabel, color: "text-[#1E2235]" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] flex flex-col gap-[6px]"
            >
              <p className="text-[13px] font-medium text-[#6B7085]">{stat.label}</p>
              <p className={`text-[28px] font-bold leading-[36px] ${stat.color}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Pintasan Modul Operator */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px]">
          {[
            {
              title: "Data Anak & Unduh Rapor ZIP",
              desc: "Tambah, ubah, impor data anak dari Excel, serta unduh seluruh rapor PDF per kelas.",
              href: "/operator/anak",
              icon: <GraduationCap className="size-[22px] text-[#4E61F6]" />,
            },
            {
              title: "Data Guru & Manajemen Kelas",
              desc: "Atur profil guru, penugasan guru mengajar per kelas, dan daftar kelas per tahun ajaran.",
              href: "/operator/guru-kelas",
              icon: <Users className="size-[22px] text-[#4E61F6]" />,
            },
            {
              title: "Periode, Indikator & Templat Narasi",
              desc: "Kelola semester aktif, aspek perkembangan, indikator, dan templat kalimat rapor.",
              href: "/operator/kurikulum",
              icon: <BookOpen className="size-[22px] text-[#4E61F6]" />,
            },
            {
              title: "Akun Pengguna & Hak Akses",
              desc: "Buat akun guru, atur ulang kata sandi, dan kelola status aktif pengguna.",
              href: "/operator/pengguna",
              icon: <ShieldCheck className="size-[22px] text-[#4E61F6]" />,
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] flex items-start gap-[14px] hover:border-[#4E61F6]/60 transition-colors"
            >
              <div className="size-[44px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
                {card.icon}
              </div>
              <div className="flex flex-col gap-[4px]">
                <h2 className="text-[16px] font-semibold text-[#1E2235]">
                  {card.title}
                </h2>
                <p className="text-[13px] leading-[19px] text-[#6B7085]">
                  {card.desc}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </DesktopShell>
  );
}
