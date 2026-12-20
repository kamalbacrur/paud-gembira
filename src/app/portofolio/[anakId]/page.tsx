"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  Calendar,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  fetchPublicPortofolioHeader,
  verifyPublicPortofolioOrtu,
  type PortofolioKaryaDetailItem,
  type PublicPortofolioHeader,
  type VerifiedParentPortofolioResult,
} from "@/lib/supabase/syncService";

function PortofolioOrtuContent() {
  const params = useParams<{ anakId: string }>();
  const searchParams = useSearchParams();
  const rawIdentifier = String(params.anakId ?? "").trim();
  const isUuidToken =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      rawIdentifier
    );
  const numericAnakId = !isUuidToken ? Number(rawIdentifier) : NaN;
  const isValidIdentifier =
    isUuidToken || (Number.isInteger(numericAnakId) && numericAnakId > 0);
  const initialSemParam = searchParams.get("sem");

  const [headerInfo, setHeaderInfo] = useState<PublicPortofolioHeader | null>(
    null
  );
  const [isLoadingHeader, setIsLoadingHeader] = useState(true);

  const [tanggalLahir, setTanggalLahir] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [verifiedData, setVerifiedData] = useState<
    VerifiedParentPortofolioResult["anak"] | null
  >(null);
  const [karyaList, setKaryaList] = useState<PortofolioKaryaDetailItem[]>([]);
  const [semesterFilter, setSemesterFilter] = useState<"Semua" | "1" | "2">(
    initialSemParam === "1" || initialSemParam === "2"
      ? initialSemParam
      : "Semua"
  );
  const [lightboxItem, setLightboxItem] =
    useState<PortofolioKaryaDetailItem | null>(null);

  useEffect(() => {
    if (!isValidIdentifier) {
      const t = window.setTimeout(() => {
        setHeaderInfo({
          found: false,
          namaPanggilan: "",
          namaKelas: "",
          totalKarya: 0,
        });
        setIsLoadingHeader(false);
      }, 0);
      return () => window.clearTimeout(t);
    }

    let cancelled = false;
    const sessionKey = `pg_ortu_dob_${rawIdentifier}`;

    const init = async () => {
      try {
        const hdr = await fetchPublicPortofolioHeader(rawIdentifier);
        if (cancelled) return;
        setHeaderInfo(hdr);

        const savedDob =
          typeof window !== "undefined"
            ? window.sessionStorage.getItem(sessionKey)
            : null;
        if (savedDob && hdr.found) {
          setTanggalLahir(savedDob);
          const res = await verifyPublicPortofolioOrtu(rawIdentifier, savedDob);
          if (!cancelled && res.valid && res.anak) {
            setVerifiedData(res.anak);
            setKaryaList(res.karyaList);
          }
        }
      } finally {
        if (!cancelled) setIsLoadingHeader(false);
      }
    };

    init().catch(() => {
      if (!cancelled) setIsLoadingHeader(false);
    });

    return () => {
      cancelled = true;
    };
  }, [rawIdentifier, isValidIdentifier]);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);

    if (!tanggalLahir.trim()) {
      setVerifyError("Pilih tanggal lahir anak terlebih dahulu.");
      return;
    }

    setIsVerifying(true);
    try {
      const res = await verifyPublicPortofolioOrtu(
        rawIdentifier,
        tanggalLahir.trim()
      );
      if (!res.valid || !res.anak) {
        setVerifyError(
          res.errorMessage ??
            "Tanggal lahir tidak sesuai dengan data siswa di PAUD Gembira."
        );
        return;
      }
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          `pg_ortu_dob_${rawIdentifier}`,
          tanggalLahir.trim()
        );
      }
      setVerifiedData(res.anak);
      setKaryaList(res.karyaList);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLockAgain = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(`pg_ortu_dob_${rawIdentifier}`);
    }
    setVerifiedData(null);
    setKaryaList([]);
    setTanggalLahir("");
    setVerifyError(null);
  };

  const filteredKarya = karyaList.filter((item) =>
    semesterFilter === "Semua" ? true : item.semester === semesterFilter
  );

  return (
    <div className="min-h-dvh w-full bg-background flex flex-col items-center px-4 py-6 md:py-10">
      <div className="w-full max-w-[680px] flex flex-col gap-4.5">
        {/* Header Identitas Sekolah */}
        <Card className="rounded-[20px] p-4.5 md:p-5.5 flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/images/logo-bkb-paud-gembira.png"
              alt="Logo BKB PAUD Gembira RW 06"
              width={44}
              height={44}
              className="size-11 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                PORTOFOLIO DIGITAL HASIL KARYA
              </p>
              <h1 className="text-[17px] md:text-[19px] font-bold text-[#1E2235] truncate">
                PAUD Gembira RW 06
              </h1>
            </div>
          </div>

          {verifiedData ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleLockAgain}
              className="shrink-0"
            >
              <Lock className="size-3.5" />
              <span>Kunci</span>
            </Button>
          ) : null}
        </Card>

        {isLoadingHeader ? (
          <Card className="rounded-[20px] py-14 px-6 items-center justify-center gap-2.5">
            <Loader2 className="size-7 text-primary animate-spin" />
            <p className="text-[14px] font-medium text-muted-foreground">
              Menyiapkan halaman portofolio anak...
            </p>
          </Card>
        ) : !headerInfo?.found ? (
          <Card className="rounded-[20px] py-12 px-6 text-center items-center gap-2">
            <p className="text-[17px] font-bold text-[#1E2235]">
              Tautan Portofolio Tidak Ditemukan
            </p>
            <p className="text-[14px] text-muted-foreground max-w-[420px]">
              Pastikan Anda memindai QR Code terbaru pada lembar rapor resmi atau
              hubungi Guru Mengajar / Operator PAUD Gembira RW 06.
            </p>
          </Card>
        ) : !verifiedData ? (
          /* GATE KEAMANAN ORANG TUA: VERIFIKASI TANGGAL LAHIR */
          <Card className="rounded-[20px] p-5.5 md:p-7 gap-4.5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="size-[42px] rounded-[12px] bg-secondary text-primary flex items-center justify-center shrink-0">
                <ShieldCheck className="size-[22px]" />
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="text-[17px] font-bold text-[#1E2235]">
                  Portofolio Ananda {headerInfo.namaPanggilan}
                </h2>
                <p className="text-[13px] leading-[20px] text-muted-foreground">
                  {headerInfo.namaKelas} · Demi menjaga privasi dokumentasi foto
                  anak, masukkan <strong>Tanggal Lahir Ananda</strong> untuk
                  membuka galeri hasil karya.
                </p>
              </div>
            </div>

            {verifyError ? (
              <Alert
                title="Verifikasi belum sesuai"
                description={verifyError}
              />
            ) : null}

            <form onSubmit={handleVerifySubmit} className="flex flex-col gap-4">
              <Input
                label="Tanggal Lahir Anak"
                type="date"
                required
                value={tanggalLahir}
                onChange={(e) => {
                  setTanggalLahir(e.target.value);
                  if (verifyError) setVerifyError(null);
                }}
              />

              <Button
                type="submit"
                disabled={isVerifying}
                leftIcon={
                  isVerifying ? (
                    <Loader2 className="size-[18px] animate-spin" />
                  ) : undefined
                }
              >
                {isVerifying
                  ? "Memverifikasi Tanggal Lahir..."
                  : "Buka Galeri Hasil Karya"}
              </Button>
            </form>

            <p className="text-[12px] text-muted-foreground text-center">
              Halaman ini bebas kertas &amp; menampilkan dokumentasi karya asli
              berkualitas HD langsung dari arsip sekolah.
            </p>
          </Card>
        ) : (
          /* GALERI PORTOFOLIO TERBUKA SETELAH VERIFIKASI BERHASIL */
          <>
            <Card className="rounded-[20px] p-5 flex-row flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar className="size-[46px] shrink-0">
                  <AvatarFallback className="bg-primary text-primary-foreground text-[16px] font-bold">
                    {verifiedData.namaAnak
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? "")
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="text-[17px] font-bold text-[#1E2235]">
                    {verifiedData.namaAnak}
                  </h2>
                  <p className="text-[13px] text-muted-foreground">
                    NISN {verifiedData.nomorInduk} · {verifiedData.namaKelas} ·{" "}
                    {verifiedData.jenisKelamin}
                  </p>
                </div>
              </div>

              <Badge variant="secondary" className="h-8 px-3 text-[12px] gap-1.5">
                <Sparkles className="size-3.5" />
                {karyaList.length} Dokumentasi Karya
              </Badge>
            </Card>

            {/* Filter Semester */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {(
                [
                  { id: "Semua", label: `Semua Semester (${karyaList.length})` },
                  {
                    id: "1",
                    label: `Semester 1 (${
                      karyaList.filter((k) => k.semester === "1").length
                    })`,
                  },
                  {
                    id: "2",
                    label: `Semester 2 (${
                      karyaList.filter((k) => k.semester === "2").length
                    })`,
                  },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={semesterFilter === tab.id ? "default" : "outline"}
                  onClick={() => setSemesterFilter(tab.id)}
                  className="rounded-[12px] h-[38px] px-3.5"
                >
                  {tab.label}
                </Button>
              ))}
            </div>

            {filteredKarya.length === 0 ? (
              <Card className="rounded-[20px] py-13 px-6 text-center items-center gap-2">
                <ImageIcon className="size-8 text-[#9EA2AE]" />
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada hasil karya pada filter ini
                </p>
                <p className="text-[13px] text-muted-foreground max-w-[380px]">
                  Dokumentasi hasil karya akan otomatis tampil di sini setelah
                  diunggah oleh Guru Mengajar.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredKarya.map((karya) => (
                  <Card
                    key={karya.id}
                    className="rounded-[18px] p-0 gap-0 overflow-hidden"
                  >
                    <div className="relative aspect-[4/3] w-full bg-[#F1F3F9] flex items-center justify-center overflow-hidden">
                      {karya.fileUrl && !karya.isPdf ? (
                        <button
                          type="button"
                          onClick={() => setLightboxItem(karya)}
                          className="group relative size-full cursor-pointer"
                        >
                          <img
                            src={karya.fileUrl}
                            alt={karya.judulKarya}
                            className="size-full object-cover group-hover:scale-[1.02] transition-transform"
                          />
                          <span className="absolute bottom-2.5 right-2.5 h-[30px] px-2.5 rounded-full bg-black/60 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                            <ZoomIn className="size-[13px]" />
                            Perbesar
                          </span>
                        </button>
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-primary">
                          <FileText className="size-9" />
                          <span className="text-[12px] font-semibold">
                            {karya.isPdf ? "Dokumen PDF Karya" : karya.namaFile}
                          </span>
                        </div>
                      )}

                      <Badge
                        variant="outline"
                        className="absolute top-2.5 left-2.5 bg-white/95 text-[#1E2235] border-0 shadow-xs"
                      >
                        Sem {karya.semester} · {karya.tahunAjaran}
                      </Badge>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="flex flex-col gap-1.5">
                        <h3 className="text-[15px] font-bold text-[#1E2235]">
                          {karya.judulKarya}
                        </h3>
                        <p className="text-[12px] font-medium text-primary flex items-center gap-1.5">
                          <Calendar className="size-[13px]" />
                          <span>
                            {karya.tanggalLabel} · {karya.judulKegiatan}
                          </span>
                        </p>
                        {karya.keterangan ? (
                          <p className="text-[13px] leading-[20px] text-[#4A4E5A] mt-0.5">
                            &ldquo;{karya.keterangan}&rdquo;
                          </p>
                        ) : null}
                      </div>

                      {karya.fileUrl ? (
                        <Button asChild variant="secondary" size="sm" fullWidth>
                          <a
                            href={karya.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={karya.namaFile}
                          >
                            {karya.isPdf ? (
                              <>
                                <ExternalLink className="size-3.5" />
                                <span>Buka Dokumen PDF</span>
                              </>
                            ) : (
                              <>
                                <Download className="size-3.5" />
                                <span>Lihat / Simpan Foto HD</span>
                              </>
                            )}
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Lightbox Zoom Foto HD berbasis Dialog shadcn/ui */}
      <Dialog
        open={Boolean(lightboxItem && lightboxItem.fileUrl)}
        onOpenChange={(nextOpen) => !nextOpen && setLightboxItem(null)}
      >
        <DialogContent className="sm:max-w-[820px] p-0 gap-0 overflow-hidden">
          {lightboxItem && lightboxItem.fileUrl ? (
            <>
              <DialogHeader className="px-5 py-3.5 border-b border-border">
                <DialogTitle className="text-[15px] truncate">
                  {lightboxItem.judulKarya}
                </DialogTitle>
                <DialogDescription className="text-[12px] truncate">
                  {lightboxItem.tanggalLabel} · Semester {lightboxItem.semester} (
                  {lightboxItem.tahunAjaran})
                </DialogDescription>
              </DialogHeader>
              <div className="bg-[#0E1020] flex items-center justify-center overflow-auto p-3">
                <img
                  src={lightboxItem.fileUrl}
                  alt={lightboxItem.judulKarya}
                  className="max-h-[68dvh] w-auto object-contain rounded-[8px]"
                />
              </div>
              {lightboxItem.keterangan ? (
                <div className="px-5 py-3 bg-card border-t border-border text-[13px] text-[#4A4E5A]">
                  <strong>Catatan Guru:</strong> {lightboxItem.keterangan}
                </div>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PortofolioOrtuPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh w-full flex items-center justify-center bg-[#F7F8FA] text-[14px] text-[#646464]">
          Menyiapkan portofolio hasil karya...
        </div>
      }
    >
      <PortofolioOrtuContent />
    </Suspense>
  );
}
