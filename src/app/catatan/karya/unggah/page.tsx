"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { KartuAnak } from "@/components/ui/KartuAnak";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import {
  loadAnakList,
  loadKaryaList,
  saveKaryaList,
  type AnakItem,
  type HasilKaryaItem,
} from "@/lib/data/guruStore";
import {
  hydrateGuruDataFromSupabase,
  syncHasilKaryaToSupabase,
} from "@/lib/supabase/syncService";
import {
  formatIsoDateToId,
  getWibDateShort,
  getWibHtmlTime,
  getWibIsoDate,
} from "@/lib/utils/wibDate";
import {
  compressImageSmart,
  detectFileKind,
  estimateCompressionSeconds,
  estimateUploadSeconds,
  formatFileSizeId,
} from "@/lib/utils/imageCompressor";

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export default function UnggahHasilKaryaPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [selectedAnakId, setSelectedAnakId] = useState<number>(
    () => loadAnakList()[0]?.id ?? 0
  );
  const [showAnakPicker, setShowAnakPicker] = useState(false);
  const [tanggalKarya, setTanggalKarya] = useState("2026-01-01");
  const [waktuKarya, setWaktuKarya] = useState("09:00");
  const [judulKarya, setJudulKarya] = useState("");
  const [keterangan, setKeterangan] = useState("");

  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    sizeMb: string;
    compressedNote?: string;
    previewUrl?: string;
    rawFile?: File;
    status: "ready" | "compress-failed" | "too-large" | "unsupported";
  } | null>(null);

  const [isCompressing, setIsCompressing] = useState(false);
  const [compressProgress, setCompressProgress] = useState<{
    fileName: string;
    originalSizeLabel: string;
    willCompress: boolean;
    percent: number;
    stageLabel: string;
    remainingSec: number;
  } | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    percent: number;
    stageLabel: string;
    remainingSec: number;
  } | null>(null);
  const [hasUploadFailed, setHasUploadFailed] = useState(false);

  const [errorAlert, setErrorAlert] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const [judulError, setJudulError] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => {
      const now = new Date();
      setTanggalKarya(getWibIsoDate(now));
      setWaktuKarya(getWibHtmlTime(now));
    }, 0);

    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const fresh = loadAnakList();
          setAnakList(fresh);
          setSelectedAnakId((prev) =>
            prev && fresh.some((a) => a.id === prev) ? prev : (fresh[0]?.id ?? 0)
          );
        }
      })
      .catch(() => {});

    return () => window.clearTimeout(t);
  }, []);

  const selectedAnak: AnakItem =
    anakList.find((a) => a.id === selectedAnakId) ??
    anakList[0] ?? {
      id: 0,
      inisial: "—",
      nama: "Belum ada data anak",
      kelas: "Tambahkan anak di Operator CMS",
      usia: "-",
    };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorAlert(null);
    setHasUploadFailed(false);
    const kind = detectFileKind(file);
    const originalSizeStr = formatFileSizeId(file.size);

    // Format tidak didukung (selain gambar & PDF)
    if (kind === "unsupported") {
      setSelectedFile({
        name: file.name,
        sizeMb: originalSizeStr,
        status: "unsupported",
      });
      setErrorAlert({
        title: "Format file belum didukung",
        description:
          "Pilih foto kamera (JPG, PNG, WEBP) atau dokumen PDF agar dapat disimpan dengan rapi.",
      });
      return;
    }

    // Khusus PDF: batas maksimal 5 MB
    if (kind === "pdf") {
      if (file.size > MAX_PDF_BYTES) {
        setSelectedFile({
          name: file.name,
          sizeMb: originalSizeStr,
          status: "too-large",
        });
        setErrorAlert({
          title: "Ukuran dokumen PDF terlalu besar",
          description:
            "Maksimal ukuran dokumen PDF adalah 5 MB. Untuk foto kamera > 5 MB, pilih berkas foto langsung agar otomatis dikompres.",
        });
        return;
      }

      setSelectedFile({
        name: file.name,
        sizeMb: originalSizeStr,
        rawFile: file,
        status: "ready",
      });

      if (!judulKarya.trim()) {
        setJudulKarya(file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "));
      }
      return;
    }

    // Khusus Gambar: tampilkan loading state + estimasi waktu kompresi
    const initialEta = estimateCompressionSeconds(file.size);
    const willCompress = file.size > 2 * 1024 * 1024;
    setSelectedFile(null);
    setIsCompressing(true);
    setCompressProgress({
      fileName: file.name,
      originalSizeLabel: originalSizeStr,
      willCompress,
      percent: 10,
      stageLabel: willCompress
        ? "Menyiapkan kompresi foto resolusi tinggi..."
        : "Memeriksa kualitas berkas foto...",
      remainingSec: initialEta,
    });

    const countdownId = window.setInterval(() => {
      setCompressProgress((prev) =>
        prev
          ? {
              ...prev,
              remainingSec: Math.max(1, prev.remainingSec - 1),
            }
          : null
      );
    }, 1000);

    try {
      const compressed = await compressImageSmart(file, {
        onProgress: (prog) => {
          setCompressProgress((prev) => ({
            fileName: prev?.fileName ?? file.name,
            originalSizeLabel: prev?.originalSizeLabel ?? originalSizeStr,
            willCompress: prev?.willCompress ?? willCompress,
            percent: prog.percent,
            stageLabel: prog.stageLabel,
            remainingSec: prog.remainingSec,
          }));
        },
      });
      const previewUrl = URL.createObjectURL(compressed.file);

      setSelectedFile({
        name: compressed.file.name,
        sizeMb: compressed.finalSizeLabel,
        compressedNote: compressed.wasCompressed
          ? `Dikompres otomatis dari ${compressed.originalSizeLabel} → ${compressed.finalSizeLabel} (HD terjaga)`
          : undefined,
        previewUrl,
        rawFile: compressed.file,
        status: "ready",
      });

      if (!judulKarya.trim()) {
        setJudulKarya(
          file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]/g, " ")
            .slice(0, 60)
        );
      }
    } catch (err) {
      const detail =
        err instanceof Error && err.message
          ? err.message
          : "Terjadi kendala saat mengompres foto kamera.";
      setSelectedFile({
        name: file.name,
        sizeMb: originalSizeStr,
        status: "compress-failed",
      });
      setErrorAlert({
        title: "Gagal mengompres gambar",
        description: `${detail} Silakan ketuk "Pilih Ulang" untuk mencoba foto lain berformat JPG atau PNG.`,
      });
    } finally {
      window.clearInterval(countdownId);
      setIsCompressing(false);
      setCompressProgress(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJudulError("");
    setErrorAlert(null);

    if (isCompressing || isUploading) return;

    if (!selectedFile || selectedFile.status !== "ready") {
      if (selectedFile?.status === "compress-failed") {
        setErrorAlert({
          title: "Kompresi gambar sebelumnya gagal",
          description:
            "Pilih ulang foto karya anak yang valid (JPG/PNG) sebelum mengunggah ke server.",
        });
        return;
      }
      setErrorAlert({
        title: "Foto karya belum dipilih",
        description:
          "Ambil atau pilih foto karya anak (JPG/PNG) atau dokumen PDF terlebih dahulu.",
      });
      return;
    }

    if (selectedAnak.id === 0) {
      setErrorAlert({
        title: "Belum ada data anak",
        description:
          "Tambahkan data anak melalui Operator CMS terlebih dahulu sebelum mengunggah karya.",
      });
      return;
    }

    if (!judulKarya.trim()) {
      setJudulError("Judul karya belum diisi");
      return;
    }

    const fileBytes = selectedFile.rawFile?.size ?? 1024 * 1024;
    const initialUploadEta = estimateUploadSeconds(fileBytes);
    setHasUploadFailed(false);
    setIsUploading(true);
    setUploadProgress({
      percent: 24,
      stageLabel: "Menyiapkan berkas & metadata karya...",
      remainingSec: initialUploadEta,
    });

    const uploadTimerId = window.setInterval(() => {
      setUploadProgress((prev) => {
        if (!prev) return null;
        const nextPercent = Math.min(88, prev.percent + 14);
        const nextStage =
          nextPercent < 65
            ? "Mengunggah foto karya ke server..."
            : "Menyimpan catatan karya ke database...";
        return {
          percent: nextPercent,
          stageLabel: nextStage,
          remainingSec: Math.max(1, prev.remainingSec - 1),
        };
      });
    }, 950);

    try {
      const cleanTanggal = tanggalKarya.trim() || getWibIsoDate();
      const cleanWaktu = waktuKarya.trim() || "09:00";
      const tanggalUnggahIso = `${cleanTanggal}T${cleanWaktu}:00+07:00`;
      const formattedLabel =
        formatIsoDateToId(cleanTanggal) || getWibDateShort();
      const onlineNow =
        typeof navigator === "undefined" ? true : navigator.onLine;

      setUploadProgress((prev) =>
        prev
          ? {
              ...prev,
              percent: Math.max(prev.percent, 48),
              stageLabel: "Mengunggah foto karya ke server...",
            }
          : null
      );

      const newKarya: HasilKaryaItem = {
        id: `kry-${Date.now()}`,
        anakId: selectedAnak.id,
        kegiatanId: "keg-1",
        judulKarya: judulKarya.trim(),
        namaFile: selectedFile.name,
        ukuranLabel: selectedFile.sizeMb,
        previewUrl: selectedFile.previewUrl,
        keterangan:
          keterangan.trim() ||
          `${selectedAnak.nama} menyelesaikan karya ${judulKarya.trim()} dengan antusias.`,
        tanggalLabel: `${formattedLabel} · ${cleanWaktu.replace(":", ".")}`,
        aspek: "Seni & Motorik Halus",
        synced: onlineNow,
      };

      const result = await syncHasilKaryaToSupabase(
        newKarya,
        selectedFile.rawFile,
        tanggalUnggahIso
      );

      // Jika sedang online tetapi server menolak unggahan, tampilkan error state jelas & izinkan coba ulang
      if (onlineNow && !result.synced && result.errorMessage) {
        setHasUploadFailed(true);
        setErrorAlert({
          title: "Gagal mengunggah ke server",
          description: result.errorMessage,
        });
        return;
      }

      setUploadProgress({
        percent: 100,
        stageLabel: "Unggahan selesai! Mengalihkan halaman...",
        remainingSec: 0,
      });

      const savedKarya: HasilKaryaItem = {
        ...newKarya,
        id: result.id ?? newKarya.id,
        previewUrl: result.signedUrl ?? newKarya.previewUrl,
        synced: result.synced,
      };

      const existing = loadKaryaList();
      saveKaryaList([savedKarya, ...existing]);
      router.push("/catatan?tab=karya&tersimpan=karya");
    } catch (err) {
      setHasUploadFailed(true);
      setErrorAlert({
        title: "Gagal mengunggah ke server",
        description:
          err instanceof Error && err.message
            ? err.message
            : "Koneksi terputus saat mengunggah foto karya. Silakan coba lagi.",
      });
    } finally {
      window.clearInterval(uploadTimerId);
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const isBusy = isCompressing || isUploading;

  return (
    <MobileShell>
      {/* Header 3.3 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[8px]">
        <Link
          href="/catatan?tab=karya"
          aria-label="Kembali"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 hover:bg-[#F7F8FA]"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
            Unggah Hasil Karya
          </h1>
          <p className="text-[14px] leading-[20px] text-[#646464] truncate">
            Dokumentasi Karya · {getWibDateShort()}
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[20px] flex flex-col gap-[12px]">
          <label className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E]">
            Anak
          </label>
          <KartuAnak
            inisial={selectedAnak.inisial}
            nama={selectedAnak.nama}
            keterangan={`${selectedAnak.kelas} · ${selectedAnak.usia}`}
            onClick={() => {
              if (!isBusy) setShowAnakPicker(true);
            }}
          />

          <div className="grid grid-cols-2 gap-[12px]">
            <Input
              label="Tanggal karya"
              type="date"
              disabled={isBusy}
              value={tanggalKarya}
              onChange={(e) => setTanggalKarya(e.target.value)}
            />
            <Input
              label="Waktu"
              type="time"
              disabled={isBusy}
              value={waktuKarya}
              onChange={(e) => setWaktuKarya(e.target.value)}
            />
          </div>

          <label className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E]">
            Foto atau file karya
          </label>

          {/* Dropzone 3.3 */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-[16px] border-[1.5px] border-dashed border-[#4E61F6]/50 bg-[#EEF0FE]/45 px-[16px] py-[22px] flex flex-col items-center justify-center gap-[6px] hover:bg-[#EEF0FE]/80 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isCompressing ? (
              <Loader2 className="size-[30px] text-[#4E61F6] animate-spin" />
            ) : (
              <img src="/icons/cloud-upload.svg" alt="" width={32} height={32} />
            )}
            <span className="text-[15px] font-semibold leading-[22px] text-[#1E2235]">
              {isCompressing
                ? "Sedang mengompres foto otomatis..."
                : isUploading
                  ? "Sedang mengunggah karya ke server..."
                  : "Ketuk untuk ambil foto atau pilih file"}
            </span>
            <span className="text-[12px] leading-[18px] text-[#6B7085] text-center">
              Foto &gt; 5 MB otomatis dikompres (500 KB–2 MB HD) · PDF maks. 5 MB
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Loading State: Proses Kompresi Gambar + Estimasi Waktu */}
          {isCompressing && compressProgress ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-[14px] border border-[#4E61F6]/35 bg-[#EEF0FE]/55 p-[14px] flex flex-col gap-[10px]"
            >
              <div className="flex items-start justify-between gap-[8px]">
                <div className="flex items-center gap-[10px] min-w-0">
                  <div className="size-[36px] rounded-[10px] bg-white border border-[#4E61F6]/20 flex items-center justify-center shrink-0">
                    <Loader2 className="size-[18px] text-[#4E61F6] animate-spin" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1E2235] truncate">
                      {compressProgress.willCompress
                        ? `Mengompres ${compressProgress.fileName}`
                        : `Memproses ${compressProgress.fileName}`}
                    </p>
                    <p className="text-[11px] text-[#6B7085]">
                      Ukuran awal {compressProgress.originalSizeLabel}
                      {compressProgress.willCompress
                        ? " → target 500 KB–2 MB (HD)"
                        : " · menjaga ketajaman asli"}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-[4px] rounded-full bg-white px-[10px] py-[4px] text-[11px] font-semibold text-[#4E61F6] border border-[#4E61F6]/25 shrink-0">
                  <Clock className="size-[12px]" />
                  {compressProgress.remainingSec > 0
                    ? `Estimasi ±${compressProgress.remainingSec} dtk`
                    : "Selesai"}
                </span>
              </div>

              <div className="w-full h-[7px] rounded-full bg-white/90 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#4E61F6] transition-all duration-300"
                  style={{ width: `${compressProgress.percent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-medium text-[#4E5368]">
                <span className="truncate">{compressProgress.stageLabel}</span>
                <span className="shrink-0 font-semibold text-[#4E61F6]">
                  {compressProgress.percent}%
                </span>
              </div>
            </div>
          ) : null}

          {/* Loading State: Proses Unggah ke Server + Estimasi Waktu */}
          {isUploading && uploadProgress ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-[14px] border border-[#4E61F6]/35 bg-[#EEF0FE]/55 p-[14px] flex flex-col gap-[10px]"
            >
              <div className="flex items-center justify-between gap-[8px]">
                <div className="flex items-center gap-[8px] min-w-0">
                  <Loader2 className="size-[18px] text-[#4E61F6] animate-spin shrink-0" />
                  <p className="text-[13px] font-semibold text-[#1E2235] truncate">
                    Mengunggah karya ke server...
                  </p>
                </div>
                <span className="inline-flex items-center gap-[4px] rounded-full bg-white px-[10px] py-[4px] text-[11px] font-semibold text-[#4E61F6] border border-[#4E61F6]/25 shrink-0">
                  <Clock className="size-[12px]" />
                  {uploadProgress.remainingSec > 0
                    ? `Estimasi ±${uploadProgress.remainingSec} dtk`
                    : "Hampir selesai"}
                </span>
              </div>

              <div className="w-full h-[7px] rounded-full bg-white/90 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#4E61F6] transition-all duration-300"
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-medium text-[#4E5368]">
                <span className="truncate">{uploadProgress.stageLabel}</span>
                <span className="shrink-0 font-semibold text-[#4E61F6]">
                  {uploadProgress.percent}%
                </span>
              </div>
            </div>
          ) : null}

          {/* File terpilih / status (Ready atau Error Kompresi / Format / Ukuran) */}
          {selectedFile && !isCompressing ? (
            <div
              className={`border rounded-[14px] p-[12px] flex items-center gap-[12px] ${
                selectedFile.status === "ready" && !hasUploadFailed
                  ? "bg-white border-[#E6E8EE]"
                  : "bg-[#FDECEC]/35 border-[#EE443F]"
              }`}
            >
              <div
                className={`size-[46px] rounded-[10px] overflow-hidden flex items-center justify-center shrink-0 ${
                  selectedFile.status === "ready" && !hasUploadFailed
                    ? "bg-[#EEF0FE]"
                    : "bg-[#FDECEC]"
                }`}
              >
                {selectedFile.previewUrl ? (
                  <img
                    src={selectedFile.previewUrl}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : selectedFile.status === "compress-failed" || hasUploadFailed ? (
                  <AlertTriangle className="size-[22px] text-[#EE443F]" />
                ) : (
                  <img src="/icons/media-image.svg" alt="" width={22} height={22} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold text-[#1E2235] truncate">
                  {selectedFile.name}
                </p>
                <p
                  className={`text-[12px] font-medium ${
                    selectedFile.status === "ready" && !hasUploadFailed
                      ? "text-[#2B8A44]"
                      : "text-[#EE443F]"
                  }`}
                >
                  {selectedFile.sizeMb} ·{" "}
                  {hasUploadFailed
                    ? "Gagal diunggah — ketuk Coba Unggah Lagi"
                    : selectedFile.status === "ready"
                      ? "Siap diunggah"
                      : selectedFile.status === "compress-failed"
                        ? "Gagal mengompres gambar"
                        : selectedFile.status === "too-large"
                          ? "Ukuran PDF melebihi 5 MB"
                          : "Format tidak didukung"}
                </p>
                {selectedFile.compressedNote ? (
                  <p className="text-[11px] text-[#4E61F6] font-medium flex items-center gap-[4px] mt-[2px]">
                    <Sparkles className="size-[12px] shrink-0" />
                    <span className="truncate">{selectedFile.compressedNote}</span>
                  </p>
                ) : null}
              </div>

              {selectedFile.status !== "ready" ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-[4px] rounded-[8px] bg-white border border-[#EE443F]/40 px-[10px] py-[6px] text-[12px] font-semibold text-[#EE443F] hover:bg-[#FDECEC] cursor-pointer shrink-0"
                >
                  <RefreshCw className="size-[13px]" />
                  Pilih Ulang
                </button>
              ) : null}

              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setSelectedFile(null);
                  setErrorAlert(null);
                  setHasUploadFailed(false);
                }}
                aria-label="Hapus file"
                className="p-[6px] text-[#6B7085] hover:text-[#EE443F] cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="size-[18px]" />
              </button>
            </div>
          ) : null}

          {errorAlert ? (
            <Alert title={errorAlert.title} description={errorAlert.description} />
          ) : null}

          <Input
            label="Judul karya"
            placeholder="Contoh: Lukisan Pelangi"
            disabled={isBusy}
            value={judulKarya}
            onChange={(e) => {
              setJudulKarya(e.target.value);
              if (judulError) setJudulError("");
            }}
            error={judulError}
          />

          <Input
            label="Catatan guru (opsional)"
            placeholder="Ceritakan proses atau ucapan anak saat berkarya"
            disabled={isBusy}
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
          />
        </div>

        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
          <Button
            type="submit"
            disabled={isBusy}
            leftIcon={
              isBusy ? (
                <Loader2 className="size-[18px] animate-spin" />
              ) : hasUploadFailed ? (
                <RefreshCw className="size-[18px]" />
              ) : undefined
            }
          >
            {isCompressing
              ? compressProgress?.remainingSec
                ? `Mengompres Foto (±${compressProgress.remainingSec} dtk)...`
                : "Mengompres Foto..."
              : isUploading
                ? uploadProgress?.remainingSec
                  ? `Mengunggah ke Server (±${uploadProgress.remainingSec} dtk)...`
                  : "Mengunggah ke Server..."
                : hasUploadFailed
                  ? "Coba Unggah Lagi"
                  : "Unggah Karya"}
          </Button>
        </footer>
      </form>

      {/* Picker Anak */}
      {showAnakPicker ? (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end bg-[rgba(14,16,32,0.45)]"
          onClick={() => setShowAnakPicker(false)}
        >
          <div
            className="w-full max-h-[70%] rounded-t-[24px] bg-white px-[20px] pt-[12px] pb-[24px] flex flex-col gap-[12px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center">
              <div className="h-[4px] w-[40px] rounded-[2px] bg-[#E6E8EE]" />
            </div>
            <h3 className="text-[16px] font-semibold text-[#1E2235]">
              Pilih anak
            </h3>
            <div className="overflow-y-auto flex flex-col gap-[8px]">
              {anakList.map((anak) => (
                <KartuAnak
                  key={anak.id}
                  inisial={anak.inisial}
                  nama={anak.nama}
                  keterangan={`${anak.kelas} · ${anak.usia}`}
                  onClick={() => {
                    setSelectedAnakId(anak.id);
                    setShowAnakPicker(false);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </MobileShell>
  );
}
