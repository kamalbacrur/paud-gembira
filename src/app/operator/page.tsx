import Link from "next/link";
import { BookOpen, GraduationCap, ShieldCheck, Users } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import {
  INITIAL_ANAK_CMS,
  INITIAL_GURU_CMS,
  INITIAL_KELAS_CMS,
} from "@/lib/data/cmsStore";

export default function DasborOperatorPage() {
  return (
    <DesktopShell
      role="operator"
      title="Dasbor Operator PAUD"
      subtitle="Kelola data master anak, guru, kelas, kurikulum, templat narasi, dan akun pengguna."
    >
      <div className="flex flex-col gap-[24px]">
        {/* 4 Kartu Statistik */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[16px]">
          {[
            { label: "Total Anak Terdaftar", value: INITIAL_ANAK_CMS.length + 62, color: "text-[#4E61F6]" },
            { label: "Guru Aktif", value: INITIAL_GURU_CMS.length, color: "text-[#1E2235]" },
            { label: "Kelas Aktif", value: INITIAL_KELAS_CMS.filter((k) => k.jumlahAnak > 0).length, color: "text-[#2B8A44]" },
            { label: "Periode Aktif", value: "Sem 1", color: "text-[#1E2235]" },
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
              desc: "Atur profil guru, penugasan wali kelas, dan daftar kelas per tahun ajaran.",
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
