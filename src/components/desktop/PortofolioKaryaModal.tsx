"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  X,
  ZoomIn,
} from "lucide-react";
import { QrCodeSvg } from "@/components/ui/QrCodeSvg";
import {
  fetchPortofolioKaryaAnakFromSupabase,
  type PortofolioKaryaDetailItem,
} from "@/lib/supabase/syncService";
import {
  buildPortofolioUrl,
  buildWhatsAppPortofolioUrl,
} from "@/lib/utils/portofolioLink";

interface PortofolioKaryaModalProps {
  anak: {
    id: number;
    nama: string;
    nomorInduk?: string;
    kelas: string;
    tanggalLahir?: string;
    namaOrangTua?: string;
    noTeleponOrtu?: string;
  };
  defaultSemester?: "Semua" | "1" | "2";
  onClose: () => void;
}

export function PortofolioKaryaModal({
  anak,
  defaultSemester = "Semua",
  onClose,
}: PortofolioKaryaModalProps) {
  const [items, setItems] = useState<PortofolioKaryaDetailItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [semesterFilter, setSemesterFilter] = useState<"Semua" | "1" | "2">(
    defaultSemester
  );
  const [copied, setCopied] = useState(false);
  const [zoomItem, setZoomItem] = useState<PortofolioKaryaDetailItem | null>(
    null
  );

  const portofolioUrl = buildPortofolioUrl(anak.id, {
    semester: semesterFilter === "Semua" ? null : semesterFilter,
  });

  const waUrl = buildWhatsAppPortofolioUrl({
    phone: anak.noTeleponOrtu,
    namaOrangTua: anak.namaOrangTua,
    namaAnak: anak.nama,
    kelas: anak.kelas,
    portofolioUrl,
  });

  useEffect(() => {
    let cancelled = false;
    fetchPortofolioKaryaAnakFromSupabase(anak.id)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [anak.id]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(portofolioUrl);
      } else {
        const temp = document.createElement("textarea");
        temp.value = portofolioUrl;
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback abaikan
    }
  };

  const filtered = items.filter((k) =>
    semesterFilter === "Semua" ? true : k.semester === semesterFilter
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.5)] flex items-center justify-center p-[20px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[860px] max-h-[90dvh] bg-white rounded-[20px] flex flex-col overflow-hidden shadow-[0_12px_40px_rgba(14,16,32,0.18)]"
      >
        {/* Header Modal */}
        <div className="px-[24px] py-[18px] border-b border-[#E6E8EE] flex items-center justify-between gap-[12px]">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-wider text-[#4E61F6]">
              PORTOFOLIO DOKUMENTASI HASIL KARYA ANAK
            </p>
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              {anak.nama}{" "}
              {anak.nomorInduk ? (
                <span className="font-normal text-[#6B7085]">
                  ({anak.nomorInduk})
                </span>
              ) : null}
            </h3>
            <p className="text-[13px] text-[#6B7085]">
              {anak.kelas}
              {anak.namaOrangTua ? ` · Orang Tua: ${anak.namaOrangTua}` : ""}
              {anak.tanggalLahir
                ? ` · Tgl Lahir (PIN Ortu): ${anak.tanggalLahir}`
                : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="size-[36px] rounded-full hover:bg-[#F7F8FA] flex items-center justify-center text-[#646464] hover:text-[#1E2235] cursor-pointer"
          >
            <X className="size-[20px]" />
          </button>
        </div>

        {/* Isi Modal */}
        <div className="flex-1 overflow-y-auto p-[24px] flex flex-col gap-[18px]">
          {/* Panel Bagikan ke Orang Tua (QR + Link + WhatsApp) */}
          <div className="rounded-[16px] border border-[#4E61F6]/30 bg-[#EEF0FE]/45 p-[14px] flex flex-wrap items-center justify-between gap-[14px]">
            <div className="flex items-center gap-[14px] min-w-0 flex-1">
              <div className="p-[6px] rounded-[10px] bg-white border border-[#E6E8EE] shrink-0">
                <QrCodeSvg value={portofolioUrl} size={62} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-[#1E2235]">
                  Akses Hemat Kertas untuk Orang Tua (QR &amp; Tautan Terproteksi)
                </p>
                <p className="text-[12px] text-[#4E5368] mt-[2px]">
                  Orang tua cukup memindai QR di rapor cetak atau membuka tautan
                  ini lalu memasukkan <strong>Tanggal Lahir Anak</strong>.
                </p>
                <p className="text-[11px] font-mono text-[#4E61F6] truncate mt-[4px]">
                  {portofolioUrl}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-[8px] shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="h-[36px] px-[12px] rounded-[10px] border border-[#E6E8EE] bg-white text-[12px] font-semibold text-[#1E2235] hover:bg-[#F7F8FA] inline-flex items-center gap-[6px] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="size-[14px] text-[#2B8A44]" />
                    <span className="text-[#2B8A44]">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-[14px]" />
                    <span>Salin Link</span>
                  </>
                )}
              </button>

              <a
                href={portofolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[36px] px-[12px] rounded-[10px] border border-[#4E61F6]/40 bg-white text-[12px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[6px]"
              >
                <ExternalLink className="size-[14px]" />
                <span>Pratinjau Ortu</span>
              </a>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[36px] px-[13px] rounded-[10px] bg-[#2B8A44] text-white text-[12px] font-semibold hover:bg-[#237238] inline-flex items-center gap-[6px]"
              >
                <MessageCircle className="size-[14px]" />
                <span>Kirim WA Ortu</span>
              </a>
            </div>
          </div>

          {/* Filter Semester */}
          <div className="flex items-center justify-between gap-[12px] flex-wrap">
            <div className="inline-flex gap-[8px]">
              {(
                [
                  { id: "Semua", label: `Semua (${items.length})` },
                  {
                    id: "1",
                    label: `Semester 1 (${
                      items.filter((k) => k.semester === "1").length
                    })`,
                  },
                  {
                    id: "2",
                    label: `Semester 2 (${
                      items.filter((k) => k.semester === "2").length
                    })`,
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSemesterFilter(t.id)}
                  className={`h-[34px] px-[14px] rounded-[10px] text-[13px] font-semibold cursor-pointer ${
                    semesterFilter === t.id
                      ? "bg-[#4E61F6] text-white"
                      : "bg-[#F7F8FA] border border-[#E6E8EE] text-[#646464] hover:text-[#1E2235]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <span className="text-[12px] text-[#6B7085]">
              Menampilkan {filtered.length} karya tersinkron dari Supabase Storage
            </span>
          </div>

          {/* Galeri Hasil Karya */}
          {isLoading ? (
            <div className="py-[56px] flex flex-col items-center justify-center gap-[10px]">
              <Loader2 className="size-[26px] text-[#4E61F6] animate-spin" />
              <p className="text-[13px] text-[#6B7085]">
                Memuat dokumentasi hasil karya dari Supabase Storage...
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-[#E6E8EE] bg-[#F7F8FA] py-[48px] px-[24px] text-center flex flex-col items-center gap-[8px]">
              <ImageIcon className="size-[32px] text-[#9EA2AE]" />
              <p className="text-[15px] font-semibold text-[#1E2235]">
                Belum ada hasil karya anak yang diunggah
              </p>
              <p className="text-[13px] text-[#6B7085] max-w-[420px]">
                Setelah Guru Mengajar mengunggah foto/dokumen hasil karya di aplikasi
                Guru, seluruh karya akan langsung tampil otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px]">
              {filtered.map((karya) => (
                <article
                  key={karya.id}
                  className="rounded-[16px] border border-[#E6E8EE] bg-white overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[16/10] bg-[#F1F3F9] flex items-center justify-center overflow-hidden">
                    {karya.fileUrl && !karya.isPdf ? (
                      <button
                        type="button"
                        onClick={() => setZoomItem(karya)}
                        className="group relative size-full cursor-pointer"
                      >
                        <img
                          src={karya.fileUrl}
                          alt={karya.judulKarya}
                          className="size-full object-cover group-hover:scale-[1.02] transition-transform"
                        />
                        <span className="absolute bottom-[8px] right-[8px] h-[28px] px-[10px] rounded-full bg-black/60 text-white text-[11px] font-semibold inline-flex items-center gap-[4px]">
                          <ZoomIn className="size-[12px]" />
                          Perbesar
                        </span>
                      </button>
                    ) : (
                      <div className="flex flex-col items-center gap-[6px] text-[#4E61F6]">
                        <FileText className="size-[32px]" />
                        <span className="text-[12px] font-semibold">
                          {karya.isPdf ? "Dokumen PDF" : karya.namaFile}
                        </span>
                      </div>
                    )}
                    <span className="absolute top-[8px] left-[8px] h-[22px] px-[8px] rounded-[6px] bg-white/95 text-[#1E2235] text-[11px] font-semibold inline-flex items-center shadow-sm">
                      Sem {karya.semester} · {karya.tahunAjaran}
                    </span>
                  </div>

                  <div className="p-[14px] flex-1 flex flex-col justify-between gap-[10px]">
                    <div>
                      <h4 className="text-[15px] font-bold text-[#1E2235]">
                        {karya.judulKarya}
                      </h4>
                      <p className="text-[12px] text-[#4E61F6] font-medium flex items-center gap-[5px] mt-[2px]">
                        <Calendar className="size-[12px]" />
                        <span>
                          {karya.tanggalLabel} · {karya.judulKegiatan}
                        </span>
                      </p>
                      {karya.keterangan ? (
                        <p className="text-[13px] leading-[19px] text-[#4A4E5A] mt-[6px]">
                          {karya.keterangan}
                        </p>
                      ) : null}
                    </div>

                    {karya.fileUrl ? (
                      <a
                        href={karya.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={karya.namaFile}
                        className="h-[34px] px-[12px] rounded-[8px] border border-[#E6E8EE] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center justify-center gap-[6px]"
                      >
                        <Download className="size-[13px]" />
                        <span>
                          {karya.isPdf ? "Buka / Unduh PDF" : "Buka / Unduh Foto HD"}
                        </span>
                      </a>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Zoom Gambar */}
      {zoomItem && zoomItem.fileUrl ? (
        <div
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-[20px]"
          onClick={() => setZoomItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[820px] bg-white rounded-[18px] overflow-hidden flex flex-col"
          >
            <div className="px-[18px] py-[12px] border-b border-[#E6E8EE] flex items-center justify-between">
              <p className="text-[15px] font-bold text-[#1E2235]">
                {zoomItem.judulKarya}
              </p>
              <button
                type="button"
                onClick={() => setZoomItem(null)}
                className="p-[6px] text-[#646464] hover:text-[#1E2235] cursor-pointer"
              >
                <X className="size-[18px]" />
              </button>
            </div>
            <div className="bg-[#0E1020] p-[12px] flex items-center justify-center">
              <img
                src={zoomItem.fileUrl}
                alt={zoomItem.judulKarya}
                className="max-h-[72dvh] w-auto object-contain rounded-[8px]"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
