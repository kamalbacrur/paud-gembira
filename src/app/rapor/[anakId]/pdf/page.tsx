"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Alert } from "@/components/ui/Alert";
import {
  ANAK_KELAS_A,
  loadRaporList,
  type RaporItem,
} from "@/lib/data/guruStore";

function PdfPreviewContent() {
  const params = useParams<{ anakId: string }>();
  const anakId = Number(params.anakId);

  const [rapor] = useState<RaporItem | null>(() => {
    const list = loadRaporList();
    return list.find((r) => r.anakId === anakId) ?? list[0] ?? null;
  });
  const [downloadError, setDownloadError] = useState(false);

  if (!rapor) {
    return (
      <MobileShell>
        <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
          Pratinjau PDF tidak tersedia.
        </div>
      </MobileShell>
    );
  }

  const anak =
    ANAK_KELAS_A.find((a) => a.id === rapor.anakId) ?? ANAK_KELAS_A[0];

  const handleDownloadPdf = () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setDownloadError(true);
      return;
    }
    setDownloadError(false);
    window.print();
  };

  return (
    <MobileShell>
      {/* Header 4.10 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px] print:hidden">
        <Link
          href={`/rapor/${anak.id}`}
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
            Pratinjau PDF
          </h1>
          <p className="text-[12px] text-[#6B7085]">Halaman 1 dari 4</p>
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
        {/* Layar 4.13 PDF gagal diunduh */}
        {downloadError ? (
          <Alert
            title="PDF belum berhasil diunduh"
            description="Koneksi internet terputus saat menyiapkan dokumen. Sambungkan internet lalu coba lagi."
          />
        ) : null}

        {/* Halaman Dokumen Rapor A4 Mini */}
        <article className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] shadow-[0_4px_16px_rgba(14,16,32,0.05)] flex flex-col gap-[12px]">
          <div className="border-b border-[#E6E8EE] pb-[10px]">
            <p className="text-[11px] font-bold tracking-wider uppercase text-[#4E61F6]">
              LAPORAN PERKEMBANGAN ANAK
            </p>
            <p className="text-[15px] font-semibold text-[#1E2235] mt-[2px]">
              PAUD Gembira RW 06 · Semester {rapor.semester}
            </p>
          </div>

          <div className="flex flex-col gap-[6px] text-[13px] border-b border-[#E6E8EE] pb-[12px]">
            {[
              { label: "Nama", value: anak.nama },
              { label: "Kelompok", value: "A (4–5 tahun)" },
              { label: "Wali kelas", value: "Rina Pratiwi" },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between">
                <span className="text-[#6B7085]">{row.label}</span>
                <span className="font-semibold text-[#1E2235]">{row.value}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-[12px]">
            {rapor.detailAspek.map((aspek) => (
              <div key={aspek.aspek} className="flex flex-col gap-[4px]">
                <p className="text-[12px] font-bold text-[#1E2235]">
                  {aspek.aspek} ({aspek.capaian})
                </p>
                <p className="text-[12px] leading-[18px] text-[#646464]">
                  {aspek.narasi}
                </p>
              </div>
            ))}
          </div>

          {/* Kolom Tanda Tangan */}
          <div className="grid grid-cols-2 gap-[16px] pt-[20px] mt-[8px] border-t border-[#E6E8EE] text-center text-[12px] text-[#6B7085]">
            <div className="flex flex-col gap-[28px]">
              <p className="font-semibold text-[#1E2235]">Kepala PAUD</p>
              <p>(Sari Wulandari)</p>
            </div>
            <div className="flex flex-col gap-[28px]">
              <p className="font-semibold text-[#1E2235]">Wali Kelas</p>
              <p>(Rina Pratiwi)</p>
            </div>
          </div>
        </article>
      </div>

      {/* Footer Cetak & Unduh PDF */}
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
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Menyiapkan pratinjau PDF...
          </div>
        </MobileShell>
      }
    >
      <PdfPreviewContent />
    </Suspense>
  );
}
