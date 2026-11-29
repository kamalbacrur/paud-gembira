"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert } from "@/components/ui/Alert";
import {
  findAnakById,
  loadRaporList,
  normalizeJenisKelamin,
  type AnakItem,
  type RaporItem,
} from "@/lib/data/guruStore";
import {
  fetchKelasCmsFromSupabase,
  fetchPenggunaCmsFromSupabase,
  fetchRaporByPeriodeForPdfFromSupabase,
  hydrateGuruDataFromSupabase,
} from "@/lib/supabase/syncService";
import { loadActiveUserProfile } from "@/lib/auth/sessionProfile";

function PdfPreviewContent() {
  const params = useParams<{ anakId: string }>();
  const searchParams = useSearchParams();
  const anakId = Number(params.anakId);

  const fromParam = searchParams.get("from");
  const periodeParam = searchParams.get("periode");
  const [activeRole] = useState(() => loadActiveUserProfile("guru").peran);

  const viewerMode: "kepala" | "operator" | "guru" =
    fromParam === "operator" || activeRole === "operator"
      ? "operator"
      : fromParam === "kepala" || activeRole === "kepala_paud"
        ? "kepala"
        : "guru";

  const [anak, setAnak] = useState<AnakItem>(() => findAnakById(anakId));
  const [rapor, setRapor] = useState<RaporItem | null>(() => {
    const list = loadRaporList();
    return list.find((r) => r.anakId === anakId) ?? null;
  });
  const [tahunAjaranLabel, setTahunAjaranLabel] = useState("2026/2027");
  const [waliKelasName, setWaliKelasName] = useState<string>("Wali Kelas");
  const [kepalaPaudName, setKepalaPaudName] =
    useState<string>("Kepala PAUD RW 06");
  const [downloadError, setDownloadError] = useState(false);

  useEffect(() => {
    const loadAll = async () => {
      const requestedPeriodeId = periodeParam ? Number(periodeParam) : null;
      const [, kelasList, penggunaList, periodeRapor] = await Promise.all([
        hydrateGuruDataFromSupabase(),
        fetchKelasCmsFromSupabase(),
        fetchPenggunaCmsFromSupabase(),
        fetchRaporByPeriodeForPdfFromSupabase(anakId, requestedPeriodeId),
      ]);

      const freshAnak = findAnakById(anakId);
      setAnak(freshAnak);

      if (periodeRapor) {
        setTahunAjaranLabel(periodeRapor.tahunAjaran);
        setRapor({
          anakId,
          semester: periodeRapor.semester,
          status: periodeRapor.status,
          observasiCount: 0,
          anekdotCount: 0,
          karyaCount: 0,
          missingAspek: [],
          tanggalDisetujui: periodeRapor.tanggalDisetujui,
          savedAtLabel: "Tersinkron",
          detailAspek: periodeRapor.detailAspek,
        });
      } else {
        const freshRapor =
          loadRaporList().find((r) => r.anakId === anakId) ?? null;
        setRapor(freshRapor);
      }

      const matchedKelas = kelasList.find(
        (k) => k.namaKelas.toLowerCase() === freshAnak.kelas.toLowerCase()
      );
      if (matchedKelas && matchedKelas.waliKelas !== "Belum ditentukan") {
        setWaliKelasName(matchedKelas.waliKelas);
      }

      const matchedKepala = penggunaList.find((u) => u.peran === "kepala_paud");
      if (matchedKepala?.nama) {
        setKepalaPaudName(matchedKepala.nama);
      }
    };

    loadAll().catch(() => {});
  }, [anakId, periodeParam]);

  const handleDownloadPdf = () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setDownloadError(true);
      return;
    }
    setDownloadError(false);
    window.print();
  };

  const backHref =
    viewerMode === "operator"
      ? "/operator/anak"
      : viewerMode === "kepala"
        ? "/kepala"
        : `/rapor/${anak.id || anakId}`;

  const backLabel =
    viewerMode === "operator"
      ? "Kembali ke Data Anak"
      : viewerMode === "kepala"
        ? "Kembali ke Dasbor Kepala"
        : "Kembali";

  const semesterLabel = rapor?.semester ?? "1";
  const detailAspek = rapor?.detailAspek ?? [];

  const documentPaper = (
    <article className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] md:p-[40px] shadow-[0_4px_20px_rgba(14,16,32,0.05)] print:shadow-none print:border-none flex flex-col gap-[18px] max-w-[780px] w-full mx-auto">
      <div className="border-b border-[#E6E8EE] pb-[14px] flex items-start justify-between gap-[12px]">
        <div>
          <p className="text-[11px] md:text-[12px] font-bold tracking-wider uppercase text-[#4E61F6]">
            LAPORAN PERKEMBANGAN ANAK NARATIF
          </p>
          <h2 className="text-[17px] md:text-[22px] font-bold text-[#1E2235] mt-[2px]">
            PAUD Gembira RW 06 · Semester {semesterLabel}
          </h2>
          <p className="text-[12px] md:text-[13px] text-[#6B7085]">
            Tahun Ajaran {tahunAjaranLabel}
          </p>
        </div>
        <span
          className={`print:hidden shrink-0 h-[28px] px-[12px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
            rapor?.status === "disetujui"
              ? "bg-[#E7F6EE] text-[#2B8A44]"
              : rapor?.status === "diajukan"
                ? "bg-[#EEF0FE] text-[#4E61F6]"
                : "bg-[#F7F8FA] text-[#6B7085]"
          }`}
        >
          {rapor?.status === "disetujui"
            ? "Disetujui Resmi"
            : rapor?.status === "diajukan"
              ? "Menunggu Tinjauan"
              : "Pratinjau Draf"}
        </span>
      </div>

      {/* Identitas Anak */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[28px] gap-y-[8px] text-[13px] md:text-[14px] border-b border-[#E6E8EE] pb-[16px]">
        {[
          { label: "Nama Lengkap", value: anak.nama },
          { label: "Nomor Induk", value: anak.nomorInduk ?? "-" },
          {
            label: "Jenis Kelamin",
            value: anak.jenisKelamin
              ? normalizeJenisKelamin(anak.jenisKelamin)
              : "-",
          },
          { label: "Kelompok / Kelas", value: `${anak.kelas} (${anak.usia})` },
          { label: "Orang Tua / Wali", value: anak.namaOrangTua ?? "-" },
          { label: "Wali Kelas", value: waliKelasName },
          {
            label: "Tanggal Disetujui",
            value: rapor?.tanggalDisetujui ?? "Belum disetujui",
          },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-[12px] py-[2px]"
          >
            <span className="text-[#6B7085]">{row.label}</span>
            <span className="font-semibold text-[#1E2235] text-right">
              {row.value}
            </span>
          </div>
        ))}
      </div>

      {/* Isi Narasi Perkembangan */}
      <div className="flex flex-col gap-[14px] py-[4px]">
        <h3 className="text-[14px] md:text-[15px] font-bold text-[#1E2235]">
          Capaian Perkembangan Anak
        </h3>
        {detailAspek.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#E6E8EE] bg-[#F7F8FA] p-[20px] text-center">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Narasi rapor belum disusun oleh Wali Kelas
            </p>
            <p className="text-[13px] text-[#6B7085] mt-[4px]">
              Dokumen ini akan terisi penuh setelah wali kelas menyusun draf narasi
              dari hasil observasi, anekdot, dan karya anak.
            </p>
          </div>
        ) : (
          detailAspek.map((aspek) => (
            <div
              key={aspek.aspek}
              className="rounded-[12px] border border-[#E6E8EE] p-[14px] md:p-[16px] flex flex-col gap-[6px]"
            >
              <div className="flex items-center justify-between gap-[8px]">
                <p className="text-[13px] md:text-[14px] font-bold text-[#1E2235]">
                  {aspek.aspek}
                </p>
                <span className="h-[22px] px-[8px] rounded-[6px] bg-[#EEF0FE] text-[#4E61F6] text-[11px] font-semibold inline-flex items-center">
                  {aspek.capaian}
                </span>
              </div>
              <p className="text-[13px] md:text-[14px] leading-[22px] text-[#4A4E5A]">
                {aspek.narasi}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Kolom Tanda Tangan */}
      <div className="grid grid-cols-2 gap-[24px] pt-[24px] mt-[8px] border-t border-[#E6E8EE] text-center text-[13px] text-[#6B7085]">
        <div className="flex flex-col gap-[44px]">
          <p className="font-semibold text-[#1E2235]">Kepala PAUD</p>
          <p className="font-medium text-[#1E2235]">({kepalaPaudName})</p>
        </div>
        <div className="flex flex-col gap-[44px]">
          <p className="font-semibold text-[#1E2235]">Wali Kelas</p>
          <p className="font-medium text-[#1E2235]">({waliKelasName})</p>
        </div>
      </div>
    </article>
  );

  // TAMPILAN DESKTOP PENUH UNTUK KEPALA PAUD & OPERATOR CMS
  if (viewerMode === "kepala" || viewerMode === "operator") {
    return (
      <DesktopShell
        role={viewerMode}
        title={`Pratinjau PDF Rapor · ${anak.nama}`}
        subtitle={`${anak.kelas} · Wali Kelas: ${waliKelasName}`}
        actions={
          <div className="flex items-center gap-[8px]">
            <Link
              href={backHref}
              className="h-[38px] px-[14px] rounded-[10px] border border-[#E6E8EE] bg-white text-[13px] font-semibold text-[#1E2235] hover:bg-[#F7F8FA] inline-flex items-center gap-[6px]"
            >
              <ArrowLeft className="size-[15px]" />
              <span>{backLabel}</span>
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-[38px] px-[14px] rounded-[10px] border border-[#4E61F6] bg-white text-[13px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[6px] cursor-pointer"
            >
              <Printer className="size-[15px]" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
            >
              <Download className="size-[15px]" />
              <span>Unduh PDF</span>
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-[16px]">
          {downloadError ? (
            <Alert
              title="PDF belum berhasil diunduh"
              description="Koneksi internet terputus saat menyiapkan dokumen. Sambungkan internet lalu coba lagi."
            />
          ) : null}
          {documentPaper}
        </div>
      </DesktopShell>
    );
  }

  // TAMPILAN MOBILE PWA UNTUK GURU
  return (
    <MobileShell>
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px] print:hidden">
        <Link
          href={backHref}
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
            Pratinjau PDF
          </h1>
          <p className="text-[12px] text-[#6B7085] truncate">{anak.nama}</p>
        </div>
        <button
          type="button"
          onClick={handleDownloadPdf}
          aria-label="Unduh PDF"
          className="size-[36px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center text-[#1E2235] cursor-pointer"
        >
          <Download className="size-[18px]" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[6px] pb-[24px] flex flex-col gap-[14px]">
        {downloadError ? (
          <Alert
            title="PDF belum berhasil diunduh"
            description="Koneksi internet terputus saat menyiapkan dokumen. Sambungkan internet lalu coba lagi."
          />
        ) : null}
        {documentPaper}
      </div>

      <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px] flex items-center gap-[12px] print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 h-[40px] rounded-[12px] border-[1.5px] border-[#4E61F6] text-[14px] font-semibold text-[#4E61F6] inline-flex items-center justify-center gap-[6px] hover:bg-[#EEF0FE]/50 cursor-pointer"
        >
          <Printer className="size-[16px]" />
          <span>Cetak</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white inline-flex items-center justify-center gap-[6px] hover:bg-[#3D50E0] cursor-pointer"
        >
          <Download className="size-[16px]" />
          <span>Unduh PDF</span>
        </button>
      </footer>
    </MobileShell>
  );
}

export default function PdfPreviewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh w-full flex items-center justify-center bg-[#F7F8FA] text-[14px] text-[#646464]">
          Menyiapkan pratinjau PDF...
        </div>
      }
    >
      <PdfPreviewContent />
    </Suspense>
  );
}
