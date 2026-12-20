"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Download,
  MessageCircle,
  Printer,
  QrCode,
} from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { KopSuratPaud } from "@/components/rapor/KopSuratPaud";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QrCodeSvg } from "@/components/ui/QrCodeSvg";
import { Switch } from "@/components/ui/switch";
import {
  findAnakById,
  loadRaporList,
  normalizeJenisKelamin,
  type AnakItem,
  type RaporItem,
} from "@/lib/data/guruStore";
import {
  fetchAnakDetailByIdFromSupabase,
  fetchAnakShareTokenFromSupabase,
  fetchKelasCmsFromSupabase,
  fetchRaporByPeriodeForPdfFromSupabase,
  hydrateGuruDataFromSupabase,
} from "@/lib/supabase/syncService";
import { loadActiveUserProfile } from "@/lib/auth/sessionProfile";
import {
  buildPortofolioUrl,
  buildWhatsAppPortofolioUrl,
} from "@/lib/utils/portofolioLink";
import { formatIsoDateLongNoDay } from "@/lib/utils/wibDate";

const KEPALA_PAUD_OFFICIAL_NAME = "Fitriyah Wulandari, S.Pd";

const DEDICATED_A4_PRINT_CSS = `
@page {
  size: A4 portrait;
  margin: 0mm;
}

@media print {
  html,
  body {
    display: block !important;
    width: 210mm !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
    overflow: visible !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  #rapor-screen-shell {
    display: none !important;
  }

  #rapor-print-only {
    display: block !important;
    width: 210mm !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
  }

  .rapor-sheet-print {
    width: 210mm !important;
    height: 296mm !important;
    min-height: 296mm !important;
    max-height: 296mm !important;
    padding: 11mm 15mm !important;
    margin: 0 !important;
    box-sizing: border-box !important;
    background: #ffffff !important;
    border: 0 !important;
    outline: 0 !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    overflow: hidden !important;
    display: grid !important;
    grid-template-rows: auto minmax(0, 1fr) auto !important;
    row-gap: 8px !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  .rapor-sheet-page-1 {
    break-after: page !important;
    page-break-after: always !important;
  }

  .rapor-sheet-page-2 {
    break-after: auto !important;
    page-break-after: auto !important;
  }
}
`;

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
  const [guruMengajarName, setGuruMengajarName] =
    useState<string>("Guru Mengajar");
  const [downloadError, setDownloadError] = useState(false);

  // Toggle ON/OFF section QR Portofolio Karya Anak (default OFF, tersimpan di localStorage)
  const [showQrPortofolio, setShowQrPortofolio] = useState(false);

  const handleToggleQrPortofolio = (checked: boolean) => {
    setShowQrPortofolio(checked);
    try {
      window.localStorage.setItem(
        "pg_rapor_show_qr_portofolio",
        checked ? "1" : "0"
      );
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  };

  const [originUrl, setOriginUrl] = useState(
    "https://paud-gembira06.vercel.app"
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (typeof window !== "undefined" && window.location?.origin) {
        setOriginUrl(window.location.origin);
      }
      try {
        const saved = window.localStorage.getItem("pg_rapor_show_qr_portofolio");
        if (saved === "1") {
          setShowQrPortofolio(true);
        }
      } catch {
        // Abaikan
      }
    }, 0);

    const loadAll = async () => {
      const requestedPeriodeId = periodeParam ? Number(periodeParam) : null;
      const [, directAnakDetail, kelasList, periodeRapor] = await Promise.all([
        hydrateGuruDataFromSupabase(),
        fetchAnakDetailByIdFromSupabase(anakId),
        fetchKelasCmsFromSupabase(),
        fetchRaporByPeriodeForPdfFromSupabase(anakId, requestedPeriodeId),
      ]);

      const freshAnak = directAnakDetail ?? findAnakById(anakId);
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
      if (matchedKelas && matchedKelas.guruMengajar !== "Belum ditentukan") {
        setGuruMengajarName(matchedKelas.guruMengajar);
      }
    };

    loadAll().catch(() => {});
    return () => window.clearTimeout(t);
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

  const [shareToken, setShareToken] = useState<string | null>(null);
  const semesterLabel: "1" | "2" = rapor?.semester === "2" ? "2" : "1";
  const detailAspek = rapor?.detailAspek ?? [];

  useEffect(() => {
    const targetId = anak.id || anakId;
    if (!targetId) return;
    let cancelled = false;
    fetchAnakShareTokenFromSupabase(targetId)
      .then((tok) => {
        if (!cancelled && tok) setShareToken(tok);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [anak.id, anakId]);

  const portofolioUrl = buildPortofolioUrl(shareToken ?? (anak.id || anakId), {
    origin: originUrl,
    semester: semesterLabel,
  });
  const waShareUrl = buildWhatsAppPortofolioUrl({
    phone: anak.noTeleponOrtu,
    namaOrangTua: anak.namaOrangTua,
    namaAnak: anak.nama,
    kelas: anak.kelas,
    portofolioUrl,
  });

  const formattedBirthDate = anak.tanggalLahir
    ? formatIsoDateLongNoDay(anak.tanggalLahir) || anak.tanggalLahir
    : "";
  const tempatTanggalLahirLabel =
    anak.tempatLahir && formattedBirthDate
      ? `${anak.tempatLahir}, ${formattedBirthDate}`
      : formattedBirthDate || anak.tempatLahir || "-";

  const biodataRows: (
    | { kind: "section"; label: string; showColon?: boolean }
    | {
        kind: "field";
        label: string;
        value: string;
        indented?: boolean;
        multiline?: boolean;
      }
  )[] = [
    { kind: "section", label: "Nama Anak Didik" },
    {
      kind: "field",
      label: "a. Nama Lengkap",
      value: anak.nama || "-",
      indented: true,
    },
    {
      kind: "field",
      label: "b. Nama Panggilan",
      value: anak.namaPanggilan || "-",
      indented: true,
    },
    { kind: "field", label: "NISN", value: anak.nomorInduk || "-" },
    {
      kind: "field",
      label: "Jenis Kelamin",
      value: normalizeJenisKelamin(anak.jenisKelamin),
    },
    {
      kind: "field",
      label: "Tempat, Tanggal Lahir",
      value: tempatTanggalLahirLabel,
    },
    { kind: "field", label: "Agama", value: anak.agama || "Islam" },
    { kind: "field", label: "Anak ke", value: anak.anakKe || "-" },
    {
      kind: "field",
      label: "Nama Orang Tua/Wali",
      value: anak.namaOrangTua || "-",
    },
    { kind: "section", label: "Pekerjaan Orang Tua/Wali", showColon: true },
    {
      kind: "field",
      label: "a. Ayah",
      value: anak.pekerjaanAyah || "-",
      indented: true,
    },
    {
      kind: "field",
      label: "b. Ibu",
      value: anak.pekerjaanIbu || "-",
      indented: true,
    },
    {
      kind: "field",
      label: "Alamat Orang Tua/Wali",
      value: anak.alamat || "-",
      multiline: true,
    },
  ];

  const qrToggleBar = (
    <div className="bg-white border border-[#E6E8EE] rounded-[12px] px-[14px] py-[10px] flex items-center justify-between gap-[12px] max-w-[794px] w-full mx-auto">
      <div className="flex items-center gap-[10px] min-w-0">
        <div className="size-[34px] rounded-[10px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
          <QrCode className="size-[17px] text-[#4E61F6]" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-[6px]">
            <p className="text-[13px] font-semibold text-[#1E2235] truncate">
              QR Portofolio Hasil Karya Anak
            </p>
            <Badge
              variant={showQrPortofolio ? "success" : "muted"}
              className="text-[10.5px] px-[7px] py-0"
            >
              {showQrPortofolio ? "Aktif" : "Nonaktif"}
            </Badge>
          </div>
          <p className="text-[11.5px] text-[#6B7085]">
            {showQrPortofolio
              ? "Ditampilkan pada Halaman 2 pratinjau & hasil cetak PDF rapor."
              : "Disembunyikan dari rapor cetak. Aktifkan kapan saja saat dibutuhkan."}
          </p>
        </div>
      </div>
      <Switch
        checked={showQrPortofolio}
        onCheckedChange={handleToggleQrPortofolio}
        aria-label="Tampilkan QR Portofolio Hasil Karya Anak"
      />
    </div>
  );

  // Konten Halaman 1: KHUSUS Data Diri Anak + Pas Foto 3x4 + TTD Kepala PAUD
  const page1InnerContent = (
    <>
      {/* Row 1 (auto): Kop Surat & Judul */}
      <div className="flex flex-col gap-[8px]">
        <KopSuratPaud />
        <div className="pt-[6px] pb-[4px] text-center">
          <h2 className="text-[17px] sm:text-[19px] print:text-[17.5px] font-bold tracking-[0.04em] uppercase text-[#0E0E0E]">
            KETERANGAN DIRI ANAK
          </h2>
        </div>
      </div>

      {/* Row 2 (1fr): Daftar Isian Keterangan Diri Anak Terdistribusi Penuh & Rapi */}
      <div className="min-h-0 flex flex-col justify-between py-[10px] px-[2px] sm:px-[6px] print:px-[4px] text-[13.5px] print:text-[13px] text-[#0E0E0E]">
        {biodataRows.map((row) =>
          row.kind === "section" ? (
            <div key={row.label} className="flex items-baseline gap-[8px]">
              <span className="w-[165px] sm:w-[215px] print:w-[195px] shrink-0 font-semibold text-[#1E2235]">
                {row.label}
              </span>
              {row.showColon ? (
                <>
                  <span className="shrink-0 font-semibold text-[#1E2235]">:</span>
                  <div className="flex-1 border-b border-dotted border-[#9EA2AE] min-h-[16px]" />
                </>
              ) : null}
            </div>
          ) : (
            <div key={row.label} className="flex items-start gap-[8px]">
              <span
                className={`w-[165px] sm:w-[215px] print:w-[195px] shrink-0 text-[#1E2235] ${
                  row.indented
                    ? "pl-[14px] sm:pl-[18px] print:pl-[16px]"
                    : "font-medium"
                }`}
              >
                {row.label}
              </span>
              <span className="shrink-0 text-[#1E2235] font-medium">:</span>
              <div
                className={`flex-1 min-w-0 border-b border-dotted border-[#7C8496] pb-[3.5px] font-semibold text-[#0E0E0E] ${
                  row.multiline
                    ? "leading-[20px] print:leading-[19px] min-h-[48px] whitespace-pre-line"
                    : ""
                }`}
              >
                {row.value}
              </div>
            </div>
          )
        )}
      </div>

      {/* Row 3 (auto): Kotak Pas Foto 3x4 cm & Tanda Tangan Kepala PAUD */}
      <div className="pt-[14px] pb-[4px] flex flex-col sm:flex-row print:flex-row items-center sm:items-end print:items-end justify-between gap-[24px] px-[4px] sm:px-[28px] print:px-[24px]">
        <div className="flex flex-col items-center sm:ml-[24px] print:ml-[20px]">
          <div
            className="w-[30mm] h-[40mm] border-[1.25px] border-[#1E2235] bg-white flex flex-col items-center justify-center text-center p-2 shrink-0"
            aria-label="Area tempel pas foto ukuran 3 kali 4 sentimeter"
          >
            <span className="text-[11px] font-semibold text-[#6B7085] print:text-[#8E95A5]">
              Pas Foto
            </span>
            <span className="text-[11px] font-medium text-[#6B7085] print:text-[#8E95A5] mt-0.5">
              3 x 4 cm
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center text-center text-[13.5px] print:text-[13px] text-[#0E0E0E] min-w-[235px]">
          <p className="tracking-[0.02em] text-[#1E2235]">
            Jakarta, ....................................
          </p>
          <p className="font-semibold text-[#1E2235] mt-[6px]">Kepala PAUD</p>
          <div className="h-[64px] print:h-[62px]" />
          <p className="font-semibold text-[#1E2235]">
            ({KEPALA_PAUD_OFFICIAL_NAME})
          </p>
        </div>
      </div>
    </>
  );

  // Konten Halaman 2: KHUSUS Penilaian Perkembangan Anak + TTD Kepala PAUD & Guru Mengajar
  const page2InnerContent = (
    <>
      {/* Row 1 (auto): Kop Surat, Judul & Identitas 4 Kolom */}
      <div className="flex flex-col gap-[8px] print:gap-[6px]">
        <KopSuratPaud />

        <div className="border-b border-[#D8DCE6] pb-[8px] print:pb-[6px] text-center">
          <p className="text-[11px] print:text-[10.5px] font-bold tracking-wider uppercase text-[#4E61F6]">
            LAPORAN PERKEMBANGAN ANAK NARATIF
          </p>
          <h2 className="text-[18px] sm:text-[20px] print:text-[16.5px] font-bold text-[#1E2235] mt-[1px]">
            PAUD Gembira RW 06
          </h2>
          <p className="text-[13.5px] sm:text-[14.5px] print:text-[12.5px] font-bold text-[#1E2235] mt-[1px]">
            Tahun Ajaran {tahunAjaranLabel}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-[28px] gap-y-[4px] print:gap-y-[2px] text-[13px] print:text-[12px] border-b border-[#D8DCE6] pb-[10px] print:pb-[6px]">
          {[
            { label: "Nama Lengkap", value: anak.nama },
            { label: "NISN", value: anak.nomorInduk ?? "-" },
            { label: "Semester", value: `Semester ${semesterLabel}` },
            {
              label: "Kelompok / Kelas",
              value: `${anak.kelas} (${anak.usia})`,
            },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-[12px] py-[1px]"
            >
              <span className="text-[#6B7085]">{row.label}</span>
              <span className="font-semibold text-[#1E2235] text-right">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Row 2 (1fr): 6 Aspek Perkembangan Terdistribusi Penuh tanpa Menabrak TTD */}
      <div className="min-h-0 flex flex-col py-[4px]">
        <h3 className="text-[13.5px] sm:text-[14.5px] print:text-[12.5px] font-bold text-[#1E2235] mb-[8px] print:mb-[6px] shrink-0">
          Capaian Perkembangan Anak
        </h3>
        {detailAspek.length === 0 ? (
          <div className="flex-1 border border-dashed border-[#D8DCE6] bg-[#FAFBFD] p-[24px] flex flex-col items-center justify-center text-center">
            <p className="text-[14px] font-semibold text-[#1E2235]">
              Narasi rapor belum disusun oleh Guru Mengajar
            </p>
            <p className="text-[13px] text-[#6B7085] mt-[4px] max-w-[440px]">
              Dokumen ini akan terisi penuh setelah guru mengajar menyusun draf
              narasi dari hasil observasi, anekdot, dan karya anak.
            </p>
          </div>
        ) : (
          <div
            className="flex-1 min-h-0 grid gap-[8px] print:gap-[6px]"
            style={{
              gridTemplateRows: `repeat(${detailAspek.length}, minmax(0, 1fr))`,
            }}
          >
            {detailAspek.map((aspek) => (
              <div
                key={aspek.aspek}
                className="min-h-0 border-b border-[#E2E5EE] last:border-b-0 py-[6px] print:py-[4px] flex flex-col justify-center gap-[3px] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-[8px]">
                  <p className="text-[13px] sm:text-[13.5px] print:text-[12px] font-bold text-[#1E2235]">
                    {aspek.aspek}
                  </p>
                  <span className="h-[20px] print:h-[18px] px-[8px] print:px-[7px] rounded-[4px] bg-[#EEF0FE] text-[#4E61F6] print:bg-transparent print:border print:border-[#1E2235] print:text-[#1E2235] text-[11px] print:text-[10px] font-semibold inline-flex items-center shrink-0">
                    {aspek.capaian}
                  </span>
                </div>
                <p className="text-[13px] print:text-[11.5px] leading-[19px] print:leading-[16px] text-[#2F3443]">
                  {aspek.narasi}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Row 3 (auto): QR Portofolio Opsional & TTD Kepala PAUD + Guru Mengajar */}
      <div className="flex flex-col gap-[10px] print:gap-[8px]">
        {showQrPortofolio ? (
          <div className="border-t border-[#D8DCE6] pt-[8px] print:pt-[6px] flex items-center gap-[12px] print:gap-[10px]">
            <div className="p-[2px] border border-[#D8DCE6] bg-white shrink-0">
              <QrCodeSvg value={portofolioUrl} size={46} />
            </div>
            <div className="min-w-0 flex-1 text-[11px] leading-[15px] print:text-[10px] print:leading-[13.5px] text-[#1E2235]">
              <p className="font-bold text-[11.5px] print:text-[10.5px] text-[#0E0E0E]">
                Portofolio Digital Hasil Karya Anak
              </p>
              <p className="text-[#4A4E5A] mt-[1px]">
                Scan QR di samping atau buka tautan berikut lalu masukkan{" "}
                <strong className="text-[#0E0E0E]">Tanggal Lahir Anak</strong>:
              </p>
              <a
                href={portofolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[10.5px] print:text-[9.5px] font-semibold text-[#4E61F6] print:text-[#0E0E0E] underline break-all inline-block mt-[1px]"
              >
                {portofolioUrl}
              </a>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-[24px] pt-[12px] print:pt-[10px] border-t border-[#D8DCE6] text-center text-[13px] print:text-[12.5px] text-[#1E2235]">
          <div
            className={`flex flex-col ${
              showQrPortofolio
                ? "gap-[44px] print:gap-[40px]"
                : "gap-[54px] print:gap-[50px]"
            }`}
          >
            <p className="font-semibold text-[#1E2235]">Kepala PAUD</p>
            <p className="font-semibold text-[#1E2235]">
              ({KEPALA_PAUD_OFFICIAL_NAME})
            </p>
          </div>
          <div
            className={`flex flex-col ${
              showQrPortofolio
                ? "gap-[44px] print:gap-[40px]"
                : "gap-[54px] print:gap-[50px]"
            }`}
          >
            <p className="font-semibold text-[#1E2235]">Guru Mengajar</p>
            <p className="font-medium text-[#1E2235] tracking-[0.04em]">
              (....................................)
            </p>
          </div>
        </div>
      </div>
    </>
  );

  // Pratinjau di layar (2 lembar A4 putih bersih tanpa border kartu & tanpa drop shadow)
  const screenTwoPages = (
    <div className="flex flex-col gap-[24px] w-full">
      <div className="flex flex-col gap-[6px] max-w-[794px] w-full mx-auto">
        <span className="text-[12px] font-semibold text-[#6B7085]">
          Halaman 1 dari 2 · Keterangan Diri Anak
        </span>
        <section className="bg-white border-0 shadow-none rounded-none px-[20px] py-[24px] sm:px-[36px] sm:py-[32px] md:px-[48px] md:py-[40px] md:min-h-[1080px] w-full grid grid-rows-[auto_1fr_auto] gap-[14px]">
          {page1InnerContent}
        </section>
      </div>

      <div className="flex flex-col gap-[6px] max-w-[794px] w-full mx-auto">
        <span className="text-[12px] font-semibold text-[#6B7085]">
          Halaman 2 dari 2 · Capaian Perkembangan Anak
        </span>
        <section className="bg-white border-0 shadow-none rounded-none px-[20px] py-[24px] sm:px-[36px] sm:py-[32px] md:px-[48px] md:py-[40px] md:min-h-[1080px] w-full grid grid-rows-[auto_1fr_auto] gap-[12px]">
          {page2InnerContent}
        </section>
      </div>
    </div>
  );

  // Root khusus Cetak/PDF (di luar Shell, 0 border, 0 shadow, 2 halaman A4 terpisah presisi)
  const printOnlyTwoPages = (
    <div id="rapor-print-only" className="hidden print:block">
      <section className="rapor-sheet-print rapor-sheet-page-1">
        {page1InnerContent}
      </section>
      <section className="rapor-sheet-print rapor-sheet-page-2">
        {page2InnerContent}
      </section>
    </div>
  );

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: DEDICATED_A4_PRINT_CSS }} />

      <div id="rapor-screen-shell" className="print:hidden">
        {viewerMode === "kepala" || viewerMode === "operator" ? (
          <DesktopShell
            role={viewerMode}
            title={`Pratinjau PDF Rapor · ${anak.nama}`}
            subtitle={`${anak.kelas} · Guru Mengajar: ${guruMengajarName}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={backHref}>
                    <ArrowLeft className="size-3.5" />
                    <span>{backLabel}</span>
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="border-[#2B8A44]/40 bg-[#E7F6EE] text-[#2B8A44] hover:bg-[#D5F0E1]"
                >
                  <a href={waShareUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-3.5" />
                    <span>WA Portofolio Ortu</span>
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="border-primary text-primary hover:bg-secondary/60"
                >
                  <Printer className="size-3.5" />
                  <span>Cetak</span>
                </Button>
                <Button type="button" size="sm" onClick={handleDownloadPdf}>
                  <Download className="size-3.5" />
                  <span>Unduh PDF</span>
                </Button>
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
              {qrToggleBar}
              {screenTwoPages}
            </div>
          </DesktopShell>
        ) : (
          <MobileShell>
            <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
              <Link
                href={backHref}
                aria-label="Kembali"
                className="size-[24px] flex items-center justify-center shrink-0"
              >
                <img
                  src="/icons/nav-arrow-left.svg"
                  alt=""
                  width={24}
                  height={24}
                />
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
              {qrToggleBar}
              {screenTwoPages}
            </div>

            <footer className="bg-card border-t border-border px-5 pt-4 pb-7 flex items-center gap-2.5">
              <Button
                asChild
                variant="outline"
                size="default"
                className="px-3 border-[#2B8A44]/40 bg-[#E7F6EE] text-[#2B8A44] hover:bg-[#D5F0E1] shrink-0"
              >
                <a href={waShareUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="size-4" />
                  <span>WA Ortu</span>
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => window.print()}
                className="flex-1 border-primary text-primary hover:bg-secondary/60"
              >
                <Printer className="size-4" />
                <span>Cetak</span>
              </Button>
              <Button
                type="button"
                size="default"
                onClick={handleDownloadPdf}
                className="flex-1"
              >
                <Download className="size-4" />
                <span>Unduh PDF</span>
              </Button>
            </footer>
          </MobileShell>
        )}
      </div>

      {printOnlyTwoPages}
    </>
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
