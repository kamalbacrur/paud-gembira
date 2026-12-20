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
  ZoomIn,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QrCodeSvg } from "@/components/ui/QrCodeSvg";
import {
  fetchAnakShareTokenFromSupabase,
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
  const [shareToken, setShareToken] = useState<string | null>(null);

  const portofolioUrl = buildPortofolioUrl(shareToken ?? anak.id, {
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
    fetchAnakShareTokenFromSupabase(anak.id)
      .then((tok) => {
        if (!cancelled && tok) setShareToken(tok);
      })
      .catch(() => {});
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
    <>
      <Dialog open onOpenChange={(nextOpen) => !nextOpen && onClose()}>
        <DialogContent className="sm:max-w-[860px] p-0 gap-0 overflow-hidden">
          {/* Header Modal */}
          <DialogHeader className="px-4 sm:px-6 py-4 border-b border-border">
            <p className="text-[11px] sm:text-[12px] font-bold uppercase tracking-wider text-primary pr-6">
              PORTOFOLIO DOKUMENTASI HASIL KARYA ANAK
            </p>
            <DialogTitle className="text-[16px] sm:text-[18px] pr-6">
              {anak.nama}{" "}
              {anak.nomorInduk ? (
                <span className="font-normal text-muted-foreground">
                  ({anak.nomorInduk})
                </span>
              ) : null}
            </DialogTitle>
            <DialogDescription>
              {anak.kelas}
              {anak.namaOrangTua ? ` · Orang Tua: ${anak.namaOrangTua}` : ""}
              {anak.tanggalLahir
                ? ` · Tgl Lahir (PIN Ortu): ${anak.tanggalLahir}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {/* Isi Modal */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4 max-h-[78dvh]">
            {/* Panel Bagikan ke Orang Tua (QR + Link + WhatsApp) */}
            <Card className="rounded-[16px] border-primary/30 bg-secondary/45 p-3.5 flex-col md:flex-row md:items-center justify-between gap-3.5 shadow-none">
              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                <div className="p-1.5 rounded-[10px] bg-card border border-border shrink-0">
                  <QrCodeSvg value={portofolioUrl} size={62} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-[#1E2235]">
                    Akses Hemat Kertas untuk Orang Tua (QR &amp; Tautan Terproteksi)
                  </p>
                  <p className="text-[12px] text-[#4E5368] mt-0.5">
                    Orang tua cukup memindai QR di rapor cetak atau membuka tautan
                    ini lalu memasukkan <strong>Tanggal Lahir Anak</strong>.
                  </p>
                  <p className="text-[11px] font-mono text-primary break-all sm:truncate mt-1">
                    {portofolioUrl}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                >
                  {copied ? (
                    <>
                      <Check className="size-3.5 text-[#2B8A44]" />
                      <span className="text-[#2B8A44]">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" />
                      <span>Salin Link</span>
                    </>
                  )}
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="border-primary/40 text-primary hover:bg-secondary"
                >
                  <a href={portofolioUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-3.5" />
                    <span>Pratinjau Ortu</span>
                  </a>
                </Button>

                <Button
                  asChild
                  size="sm"
                  className="bg-[#2B8A44] hover:bg-[#237238] text-white"
                >
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-3.5" />
                    <span>Kirim WA Ortu</span>
                  </a>
                </Button>
              </div>
            </Card>

            {/* Filter Semester */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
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
                  <Button
                    key={t.id}
                    type="button"
                    size="sm"
                    variant={semesterFilter === t.id ? "default" : "outline"}
                    onClick={() => setSemesterFilter(t.id)}
                  >
                    {t.label}
                  </Button>
                ))}
              </div>

              <span className="text-[12px] text-muted-foreground">
                Menampilkan {filtered.length} karya tersinkron dari Supabase Storage
              </span>
            </div>

            {/* Galeri Hasil Karya */}
            {isLoading ? (
              <div className="py-14 flex flex-col items-center justify-center gap-2.5">
                <Loader2 className="size-6.5 text-primary animate-spin" />
                <p className="text-[13px] text-muted-foreground">
                  Memuat dokumentasi hasil karya dari Supabase Storage...
                </p>
              </div>
            ) : filtered.length === 0 ? (
              <Card className="rounded-[16px] border-dashed bg-background py-12 px-6 text-center items-center gap-2 shadow-none">
                <ImageIcon className="size-8 text-[#9EA2AE]" />
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada hasil karya anak yang diunggah
                </p>
                <p className="text-[13px] text-muted-foreground max-w-[420px]">
                  Setelah Guru Mengajar mengunggah foto/dokumen hasil karya di aplikasi
                  Guru, seluruh karya akan langsung tampil otomatis di sini.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filtered.map((karya) => (
                  <Card
                    key={karya.id}
                    className="rounded-[16px] p-0 gap-0 overflow-hidden"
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
                          <span className="absolute bottom-2 right-2 h-7 px-2.5 rounded-full bg-black/60 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                            <ZoomIn className="size-3" />
                            Perbesar
                          </span>
                        </button>
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-primary">
                          <FileText className="size-8" />
                          <span className="text-[12px] font-semibold">
                            {karya.isPdf ? "Dokumen PDF" : karya.namaFile}
                          </span>
                        </div>
                      )}
                      <Badge
                        variant="outline"
                        className="absolute top-2 left-2 rounded-[6px] bg-white/95 border-0 shadow-xs"
                      >
                        Sem {karya.semester} · {karya.tahunAjaran}
                      </Badge>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <h4 className="text-[15px] font-bold text-[#1E2235]">
                          {karya.judulKarya}
                        </h4>
                        <p className="text-[12px] text-primary font-medium flex items-center gap-1.5 mt-0.5">
                          <Calendar className="size-3" />
                          <span>
                            {karya.tanggalLabel} · {karya.judulKegiatan}
                          </span>
                        </p>
                        {karya.keterangan ? (
                          <p className="text-[13px] leading-[19px] text-[#4A4E5A] mt-1.5">
                            {karya.keterangan}
                          </p>
                        ) : null}
                      </div>

                      {karya.fileUrl ? (
                        <Button asChild variant="outline" size="sm" fullWidth>
                          <a
                            href={karya.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={karya.namaFile}
                          >
                            <Download className="size-3.5" />
                            <span>
                              {karya.isPdf ? "Buka / Unduh PDF" : "Buka / Unduh Foto HD"}
                            </span>
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Lightbox Zoom Gambar berbasis Dialog shadcn/ui */}
      <Dialog
        open={Boolean(zoomItem && zoomItem.fileUrl)}
        onOpenChange={(nextOpen) => !nextOpen && setZoomItem(null)}
      >
        <DialogContent className="sm:max-w-[820px] p-0 gap-0 overflow-hidden">
          {zoomItem && zoomItem.fileUrl ? (
            <>
              <DialogHeader className="px-5 py-3 border-b border-border">
                <DialogTitle className="text-[15px]">
                  {zoomItem.judulKarya}
                </DialogTitle>
              </DialogHeader>
              <div className="bg-[#0E1020] p-3 flex items-center justify-center">
                <img
                  src={zoomItem.fileUrl}
                  alt={zoomItem.judulKarya}
                  className="max-h-[72dvh] w-auto object-contain rounded-[8px]"
                />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
