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
  X,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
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
  const anakId = Number(params.anakId);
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
    if (!anakId || Number.isNaN(anakId)) {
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
    const sessionKey = `pg_ortu_dob_${anakId}`;

    const init = async () => {
      try {
        const hdr = await fetchPublicPortofolioHeader(anakId);
        if (cancelled) return;
        setHeaderInfo(hdr);

        const savedDob =
          typeof window !== "undefined"
            ? window.sessionStorage.getItem(sessionKey)
            : null;
        if (savedDob && hdr.found) {
          setTanggalLahir(savedDob);
          const res = await verifyPublicPortofolioOrtu(anakId, savedDob);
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
  }, [anakId]);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);

    if (!tanggalLahir.trim()) {
      setVerifyError("Pilih tanggal lahir anak terlebih dahulu.");
      return;
    }

    setIsVerifying(true);
    try {
      const res = await verifyPublicPortofolioOrtu(anakId, tanggalLahir.trim());
      if (!res.valid || !res.anak) {
        setVerifyError(
          res.errorMessage ??
            "Tanggal lahir tidak sesuai dengan data siswa di PAUD Gembira."
        );
        return;
      }
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(`pg_ortu_dob_${anakId}`, tanggalLahir.trim());
      }
      setVerifiedData(res.anak);
      setKaryaList(res.karyaList);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLockAgain = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(`pg_ortu_dob_${anakId}`);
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
    <div className="min-h-dvh w-full bg-[#F7F8FA] flex flex-col items-center px-[16px] py-[24px] md:py-[40px]">
      <div className="w-full max-w-[680px] flex flex-col gap-[18px]">
        {/* Header Identitas Sekolah */}
        <header className="bg-white border border-[#E6E8EE] rounded-[20px] p-[18px] md:p-[22px] flex items-center justify-between gap-[12px] shadow-[0_2px_12px_rgba(14,16,32,0.03)]">
          <div className="flex items-center gap-[12px] min-w-0">
            <div className="size-[44px] rounded-[14px] bg-[#4E61F6] flex items-center justify-center shrink-0">
              <img src="/icons/book.svg" alt="" width={24} height={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E61F6]">
                PORTOFOLIO DIGITAL HASIL KARYA
              </p>
              <h1 className="text-[17px] md:text-[19px] font-bold text-[#1E2235] truncate">
                PAUD Gembira RW 06
              </h1>
            </div>
          </div>

          {verifiedData ? (
            <button
              type="button"
              onClick={handleLockAgain}
              className="h-[34px] px-[12px] rounded-[10px] border border-[#E6E8EE] text-[12px] font-semibold text-[#646464] hover:text-[#1E2235] hover:bg-[#F7F8FA] inline-flex items-center gap-[6px] shrink-0 cursor-pointer"
            >
              <Lock className="size-[13px]" />
              <span>Kunci</span>
            </button>
          ) : null}
        </header>

        {isLoadingHeader ? (
          <div className="bg-white border border-[#E6E8EE] rounded-[20px] py-[56px] px-[24px] flex flex-col items-center justify-center gap-[10px]">
            <Loader2 className="size-[28px] text-[#4E61F6] animate-spin" />
            <p className="text-[14px] font-medium text-[#6B7085]">
              Menyiapkan halaman portofolio anak...
            </p>
          </div>
        ) : !headerInfo?.found ? (
          <div className="bg-white border border-[#E6E8EE] rounded-[20px] py-[48px] px-[24px] text-center flex flex-col items-center gap-[8px]">
            <p className="text-[17px] font-bold text-[#1E2235]">
              Tautan Portofolio Tidak Ditemukan
            </p>
            <p className="text-[14px] text-[#6B7085] max-w-[420px]">
              Pastikan Anda memindai QR Code terbaru pada lembar rapor resmi atau
              hubungi Guru Mengajar / Operator PAUD Gembira RW 06.
            </p>
          </div>
        ) : !verifiedData ? (
          /* GATE KEAMANAN ORANG TUA: VERIFIKASI TANGGAL LAHIR */
          <section className="bg-white border border-[#E6E8EE] rounded-[20px] p-[22px] md:p-[28px] flex flex-col gap-[18px] shadow-[0_4px_20px_rgba(14,16,32,0.04)]">
            <div className="flex items-start gap-[12px]">
              <div className="size-[42px] rounded-[12px] bg-[#EEF0FE] text-[#4E61F6] flex items-center justify-center shrink-0">
                <ShieldCheck className="size-[22px]" />
              </div>
              <div className="flex flex-col gap-[4px]">
                <h2 className="text-[17px] font-bold text-[#1E2235]">
                  Portofolio Ananda {headerInfo.namaPanggilan}
                </h2>
                <p className="text-[13px] leading-[20px] text-[#6B7085]">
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

            <form onSubmit={handleVerifySubmit} className="flex flex-col gap-[16px]">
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

            <p className="text-[12px] text-[#6B7085] text-center">
              Halaman ini bebas kertas &amp; menampilkan dokumentasi karya asli
              berkualitas HD langsung dari arsip sekolah.
            </p>
          </section>
        ) : (
          /* GALERI PORTOFOLIO TERBUKA SETELAH VERIFIKASI BERHASIL */
          <>
            <section className="bg-white border border-[#E6E8EE] rounded-[20px] p-[20px] flex flex-wrap items-center justify-between gap-[12px]">
              <div className="flex items-center gap-[12px]">
                <div className="size-[46px] rounded-full bg-[#4E61F6] text-white text-[16px] font-bold flex items-center justify-center shrink-0">
                  {verifiedData.namaAnak
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? "")
                    .join("")}
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-[#1E2235]">
                    {verifiedData.namaAnak}
                  </h2>
                  <p className="text-[13px] text-[#6B7085]">
                    No. Induk {verifiedData.nomorInduk} · {verifiedData.namaKelas} ·{" "}
                    {verifiedData.jenisKelamin}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-[6px] h-[32px] px-[12px] rounded-full bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold">
                <Sparkles className="size-[14px]" />
                {karyaList.length} Dokumentasi Karya
              </span>
            </section>

            {/* Filter Semester */}
            <div className="flex items-center gap-[8px] overflow-x-auto pb-[2px]">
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
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSemesterFilter(tab.id)}
                  className={`h-[38px] px-[14px] rounded-[12px] text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    semesterFilter === tab.id
                      ? "bg-[#4E61F6] text-white"
                      : "bg-white border border-[#E6E8EE] text-[#646464] hover:text-[#1E2235]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filteredKarya.length === 0 ? (
              <div className="bg-white border border-[#E6E8EE] rounded-[20px] py-[52px] px-[24px] text-center flex flex-col items-center gap-[8px]">
                <ImageIcon className="size-[32px] text-[#9EA2AE]" />
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada hasil karya pada filter ini
                </p>
                <p className="text-[13px] text-[#6B7085] max-w-[380px]">
                  Dokumentasi hasil karya akan otomatis tampil di sini setelah
                  diunggah oleh Guru Mengajar.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
                {filteredKarya.map((karya) => (
                  <article
                    key={karya.id}
                    className="bg-white border border-[#E6E8EE] rounded-[18px] overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(14,16,32,0.03)]"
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
                          <span className="absolute bottom-[10px] right-[10px] h-[30px] px-[10px] rounded-full bg-black/60 text-white text-[11px] font-semibold inline-flex items-center gap-[4px]">
                            <ZoomIn className="size-[13px]" />
                            Perbesar
                          </span>
                        </button>
                      ) : (
                        <div className="flex flex-col items-center gap-[6px] text-[#4E61F6]">
                          <FileText className="size-[36px]" />
                          <span className="text-[12px] font-semibold">
                            {karya.isPdf ? "Dokumen PDF Karya" : karya.namaFile}
                          </span>
                        </div>
                      )}

                      <span className="absolute top-[10px] left-[10px] h-[24px] px-[10px] rounded-full bg-white/95 text-[#1E2235] text-[11px] font-semibold inline-flex items-center shadow-sm">
                        Sem {karya.semester} · {karya.tahunAjaran}
                      </span>
                    </div>

                    <div className="p-[16px] flex-1 flex flex-col justify-between gap-[12px]">
                      <div className="flex flex-col gap-[6px]">
                        <h3 className="text-[15px] font-bold text-[#1E2235]">
                          {karya.judulKarya}
                        </h3>
                        <p className="text-[12px] font-medium text-[#4E61F6] flex items-center gap-[5px]">
                          <Calendar className="size-[13px]" />
                          <span>
                            {karya.tanggalLabel} · {karya.judulKegiatan}
                          </span>
                        </p>
                        {karya.keterangan ? (
                          <p className="text-[13px] leading-[20px] text-[#4A4E5A] mt-[2px]">
                            &ldquo;{karya.keterangan}&rdquo;
                          </p>
                        ) : null}
                      </div>

                      {karya.fileUrl ? (
                        <a
                          href={karya.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={karya.namaFile}
                          className="h-[38px] px-[14px] rounded-[10px] border border-[#4E61F6]/40 bg-[#EEF0FE]/45 text-[13px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center justify-center gap-[6px]"
                        >
                          {karya.isPdf ? (
                            <>
                              <ExternalLink className="size-[14px]" />
                              <span>Buka Dokumen PDF</span>
                            </>
                          ) : (
                            <>
                              <Download className="size-[14px]" />
                              <span>Lihat / Simpan Foto HD</span>
                            </>
                          )}
                        </a>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Lightbox Zoom Foto HD */}
      {lightboxItem && lightboxItem.fileUrl ? (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-[16px]"
          onClick={() => setLightboxItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[820px] max-h-[90dvh] bg-white rounded-[20px] overflow-hidden flex flex-col"
          >
            <div className="px-[18px] py-[12px] border-b border-[#E6E8EE] flex items-center justify-between gap-[12px]">
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-[#1E2235] truncate">
                  {lightboxItem.judulKarya}
                </p>
                <p className="text-[12px] text-[#6B7085] truncate">
                  {lightboxItem.tanggalLabel} · Semester {lightboxItem.semester} (
                  {lightboxItem.tahunAjaran})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="size-[34px] rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#1E2235] cursor-pointer"
              >
                <X className="size-[18px]" />
              </button>
            </div>
            <div className="flex-1 bg-[#0E1020] flex items-center justify-center overflow-auto p-[12px]">
              <img
                src={lightboxItem.fileUrl}
                alt={lightboxItem.judulKarya}
                className="max-h-[70dvh] w-auto object-contain rounded-[8px]"
              />
            </div>
            {lightboxItem.keterangan ? (
              <div className="px-[18px] py-[12px] bg-white border-t border-[#E6E8EE] text-[13px] text-[#4A4E5A]">
                <strong>Catatan Guru:</strong> {lightboxItem.keterangan}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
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
