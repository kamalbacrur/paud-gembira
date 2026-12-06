"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  History,
  ShieldCheck,
  Users,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AnakCmsItem } from "@/lib/data/cmsStore";
import {
  fetchAnakCmsFromSupabase,
  fetchOperatorDashboardStats,
} from "@/lib/supabase/syncService";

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
  const [anakRows, setAnakRows] = useState<AnakCmsItem[]>([]);

  useEffect(() => {
    Promise.all([fetchOperatorDashboardStats(), fetchAnakCmsFromSupabase()])
      .then(([res, anakRes]) => {
        setStats(res);
        if (!anakRes.errorMessage) {
          setAnakRows(anakRes.rows);
        }
      })
      .catch(() => {});
  }, []);

  const totalSiswa = anakRows.length || stats.totalAnak;
  const siapUnduhCount = anakRows.filter(
    (a) => a.statusRapor === "Disetujui"
  ).length;
  const drafProsesCount = anakRows.filter(
    (a) => a.statusRapor !== "Disetujui"
  ).length;
  const menungguKepsekCount = anakRows.filter(
    (a) => a.statusRapor === "Diajukan"
  ).length;
  const siapPct =
    totalSiswa > 0 ? Math.round((siapUnduhCount / totalSiswa) * 100) : 0;

  return (
    <DesktopShell
      role="operator"
      title="Dasbor Operator PAUD"
      subtitle="Pusat kendali data induk siswa, kesiapan cetak rapor, penugasan guru-kelas, kurikulum, dan hak akses akun."
    >
      <div className="flex flex-col gap-[20px]">
        {stats.dbError ? (
          <Alert
            title="Izin Tabel Supabase Perlu Diaktifkan"
            description={stats.dbError}
          />
        ) : null}

        {/* 4 Kartu Statistik Live Supabase (2x2 di HP, 4 Kolom di Desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-[16px]">
          {[
            {
              label: "Total Anak Terdaftar",
              value: stats.totalAnak,
              color: "text-[#4E61F6]",
            },
            {
              label: "Guru Aktif",
              value: stats.totalGuru,
              color: "text-[#1E2235]",
            },
            {
              label: "Kelas Aktif",
              value: stats.totalKelas,
              color: "text-[#2B8A44]",
            },
            {
              label: "Periode Aktif",
              value: stats.periodeLabel,
              color: "text-[#1E2235]",
            },
          ].map((stat) => (
            <Card key={stat.label} className="p-3.5 sm:p-[20px] gap-1">
              <p className="text-[12px] sm:text-[13px] font-medium text-[#6B7085] leading-snug">
                {stat.label}
              </p>
              <p
                className={`text-[22px] sm:text-[28px] font-bold leading-tight ${stat.color}`}
              >
                {stat.value}
              </p>
            </Card>
          ))}
        </div>

        {/* Panel Kesiapan Cetak Rapor Semester Aktif (Pintasan Langsung Terfilter) */}
        <Card className="p-4 sm:p-[20px] gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15.5px] sm:text-[16px] font-semibold text-[#1E2235]">
                  Kesiapan Cetak Rapor · {stats.periodeLabel}
                </h2>
                <Badge variant="secondary" className="rounded-[6px] text-[11px]">
                  {siapPct}% Siap Cetak
                </Badge>
              </div>
              <p className="text-[13px] text-[#6B7085] mt-0.5">
                Klik status di bawah untuk langsung memfilter siswa yang rapornya sudah siap diunduh atau masih draf.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild className="w-fit">
              <Link href="/operator/anak?tab=riwayat">
                <History className="size-[14px]" />
                <span>Arsip Semester Lalu</span>
              </Link>
            </Button>
          </div>

          <div className="h-2 w-full rounded-full bg-[#EEF0F6] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1A7F4B] transition-all duration-300"
              style={{ width: `${siapPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href="/operator/anak?status=siap"
              className="group rounded-[14px] border border-[#1A7F4B]/25 bg-[#E7F6EE]/45 hover:bg-[#E7F6EE]/80 p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="size-10 rounded-[10px] bg-white border border-[#1A7F4B]/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="size-5 text-[#1A7F4B]" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-[#1A7F4B]">
                    Rapor Siap Diunduh
                  </p>
                  <p className="text-[22px] font-bold text-[#1E2235] leading-tight">
                    {siapUnduhCount}{" "}
                    <span className="text-[13px] font-normal text-[#6B7085]">
                      siswa
                    </span>
                  </p>
                  <p className="text-[12px] text-[#6B7085] mt-0.5">
                    Telah disetujui Kepala PAUD &amp; siap unduh PDF/ZIP
                  </p>
                </div>
              </div>
              <ArrowRight className="size-4 text-[#1A7F4B] shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </Link>

            <Link
              href="/operator/anak?status=draf_proses"
              className="group rounded-[14px] border border-[#C87A0A]/25 bg-[#FFF1DB]/45 hover:bg-[#FFF1DB]/80 p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="size-10 rounded-[10px] bg-white border border-[#C87A0A]/20 flex items-center justify-center shrink-0">
                  <Clock className="size-5 text-[#C87A0A]" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-[#C87A0A]">
                    Masih Draf / Proses
                  </p>
                  <p className="text-[22px] font-bold text-[#1E2235] leading-tight">
                    {drafProsesCount}{" "}
                    <span className="text-[13px] font-normal text-[#6B7085]">
                      siswa
                    </span>
                  </p>
                  <p className="text-[12px] text-[#6B7085] mt-0.5">
                    {menungguKepsekCount} menunggu persetujuan Kepsek ·{" "}
                    {Math.max(0, drafProsesCount - menungguKepsekCount)} draf/belum disusun
                  </p>
                </div>
              </div>
              <ArrowRight className="size-4 text-[#C87A0A] shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </Card>

        {/* Alur & Modul Kerja Operator (Terurut sesuai Arsitektur Informasi) */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-bold uppercase tracking-wider text-[#6B7085]">
              Modul Pengelolaan Data Induk &amp; Akses
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px]">
            {[
              {
                step: "Modul Utama",
                title: "Data Anak, Filter Rapor & Unduh ZIP",
                desc: "Kelola 14 kolom biodata siswa, impor Excel, pisahkan rapor siap unduh vs draf, serta kelola riwayat semester.",
                href: "/operator/anak",
                icon: <GraduationCap className="size-[22px] text-[#4E61F6]" />,
              },
              {
                step: "Akademik & Pengajar",
                title: "Guru & Manajemen Kelas",
                desc: "Atur profil guru (No. UKG & kontak), daftar kelompok kelas, serta penugasan guru mengajar per kelas.",
                href: "/operator/guru-kelas",
                icon: <Users className="size-[22px] text-[#4E61F6]" />,
              },
              {
                step: "Standar Capaian",
                title: "Kurikulum, Periode & Templat Narasi",
                desc: "Atur semester aktif (Ganjil/Genap), indikator aspek perkembangan, dan templat kalimat rapor guru.",
                href: "/operator/kurikulum",
                icon: <BookOpen className="size-[22px] text-[#4E61F6]" />,
              },
              {
                step: "Keamanan & Login",
                title: "Akun & Hak Akses Pengguna",
                desc: "Kelola status aktif login, reset kata sandi, serta pembuatan akun Kepala PAUD, Operator, maupun Guru.",
                href: "/operator/pengguna",
                icon: <ShieldCheck className="size-[22px] text-[#4E61F6]" />,
              },
            ].map((card) => (
              <Link key={card.href} href={card.href} className="block group">
                <Card className="p-4 sm:p-[20px] flex-row items-start gap-[14px] group-hover:border-[#4E61F6]/60 transition-colors h-full">
                  <div className="size-[44px] rounded-[12px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
                    {card.icon}
                  </div>
                  <div className="flex flex-col gap-[4px] min-w-0 flex-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#4E61F6]">
                      {card.step}
                    </span>
                    <h3 className="text-[15.5px] sm:text-[16px] font-semibold text-[#1E2235] group-hover:text-[#4E61F6] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-[13px] leading-[19px] text-[#6B7085]">
                      {card.desc}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </DesktopShell>
  );
}
