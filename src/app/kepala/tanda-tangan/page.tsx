"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  PenTool,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { loadAnakList, type AnakItem } from "@/lib/data/guruStore";
import {
  hydrateGuruDataFromSupabase,
  uploadSignatureAndBulkSignRapor,
} from "@/lib/supabase/syncService";
import {
  compressImageSmart,
  detectFileKind,
  estimateCompressionSeconds,
  estimateUploadSeconds,
  formatFileSizeId,
} from "@/lib/utils/imageCompressor";

export default function KepalaTandaTanganPage() {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [sigCompressedNote, setSigCompressedNote] = useState<string | null>(null);

  const [isCompressingSig, setIsCompressingSig] = useState(false);
  const [sigCompressProgress, setSigCompressProgress] = useState<{
    fileName: string;
    originalSizeLabel: string;
    percent: number;
    stageLabel: string;
    remainingSec: number;
  } | null>(null);
  const [sigCompressFailed, setSigCompressFailed] = useState(false);

  const [fileError, setFileError] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const [selectedAnakIds, setSelectedAnakIds] = useState<number[]>([]);
  const [isSigning, setIsSigning] = useState(false);
  const [signUploadProgress, setSignUploadProgress] = useState<{
    percent: number;
    stageLabel: string;
    remainingSec: number;
  } | null>(null);
  const [signSuccess, setSignSuccess] = useState<string | null>(null);

  useEffect(() => {
    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const fresh = loadAnakList();
          setAnakList(fresh);
          setSelectedAnakIds(fresh.map((a) => a.id));
        }
      })
      .catch(() => {});
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setFileError(null);
    setSignSuccess(null);
    setSigCompressFailed(false);
    setSigCompressedNote(null);

    if (detectFileKind(file) !== "image") {
      setSigCompressFailed(true);
      setFileError({
        title: "Format tanda tangan tidak didukung",
        description:
          "Berkas tanda tangan harus berformat gambar (PNG transparan atau JPG).",
      });
      return;
    }

    const originalSizeLabel = formatFileSizeId(file.size);
    const initialEta = estimateCompressionSeconds(file.size);
    setIsCompressingSig(true);
    setSigCompressProgress({
      fileName: file.name,
      originalSizeLabel,
      percent: 12,
      stageLabel: "Menyiapkan optimalisasi berkas tanda tangan...",
      remainingSec: initialEta,
    });

    const timerId = window.setInterval(() => {
      setSigCompressProgress((prev) =>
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
        preserveTransparency: true,
        maxBytes: 1.5 * 1024 * 1024,
        triggerAboveBytes: 1.5 * 1024 * 1024,
        onProgress: (prog) => {
          setSigCompressProgress((prev) => ({
            fileName: prev?.fileName ?? file.name,
            originalSizeLabel: prev?.originalSizeLabel ?? originalSizeLabel,
            percent: prog.percent,
            stageLabel: prog.stageLabel,
            remainingSec: prog.remainingSec,
          }));
        },
      });
      setSignatureFile(compressed.file);
      setSignatureUrl(URL.createObjectURL(compressed.file));
      setSigCompressedNote(
        compressed.wasCompressed
          ? `Dikompres otomatis dari ${compressed.originalSizeLabel} → ${compressed.finalSizeLabel}`
          : `Ukuran siap unggah (${compressed.finalSizeLabel})`
      );
    } catch (err) {
      setSigCompressFailed(true);
      setSignatureFile(null);
      setSignatureUrl(null);
      const detail =
        err instanceof Error && err.message
          ? err.message
          : "Gagal memproses berkas gambar tanda tangan.";
      setFileError({
        title: "Gagal mengompres gambar tanda tangan",
        description: `${detail} Silakan pilih ulang berkas PNG transparan atau JPG yang valid.`,
      });
    } finally {
      window.clearInterval(timerId);
      setIsCompressingSig(false);
      setSigCompressProgress(null);
    }
  };

  const toggleAnak = (id: number) => {
    if (isSigning) return;
    setSelectedAnakIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkSign = async () => {
    if (isCompressingSig || isSigning) return;
    if (!signatureUrl) {
      setFileError({
        title: "Tanda tangan belum dipilih",
        description:
          "Unggah gambar tanda tangan terlebih dahulu sebelum membubuhkan ke rapor.",
      });
      return;
    }

    const initialEta = estimateUploadSeconds(signatureFile?.size ?? 512 * 1024);
    setIsSigning(true);
    setSignSuccess(null);
    setFileError(null);
    setSignUploadProgress({
      percent: 28,
      stageLabel: "Mengunggah berkas tanda tangan ke server...",
      remainingSec: initialEta,
    });

    const uploadTimerId = window.setInterval(() => {
      setSignUploadProgress((prev) => {
        if (!prev) return null;
        const nextPercent = Math.min(88, prev.percent + 16);
        return {
          percent: nextPercent,
          stageLabel:
            nextPercent < 65
              ? "Mengunggah tanda tangan ke Supabase Storage..."
              : `Menyimpan persetujuan ${selectedAnakIds.length} rapor di database...`,
          remainingSec: Math.max(1, prev.remainingSec - 1),
        };
      });
    }, 950);

    try {
      const res = await uploadSignatureAndBulkSignRapor(
        signatureFile,
        selectedAnakIds
      );
      if (!res.synced) {
        setFileError({
          title: "Gagal mengunggah & menyimpan tanda tangan",
          description:
            res.errorMessage ?? "Gagal menyimpan persetujuan rapor ke Supabase.",
        });
        return;
      }
      setSignUploadProgress({
        percent: 100,
        stageLabel: "Berhasil disimpan! Memperbarui data...",
        remainingSec: 0,
      });
      if (res.signedUrl) {
        setSignatureUrl(res.signedUrl);
      }
      await hydrateGuruDataFromSupabase();
      setSignSuccess(
        `Tanda tangan digital berhasil disimpan & ${selectedAnakIds.length} rapor telah disetujui di database.`
      );
    } catch (err) {
      setFileError({
        title: "Gagal mengunggah ke server",
        description:
          err instanceof Error && err.message
            ? err.message
            : "Terjadi gangguan jaringan saat mengunggah tanda tangan.",
      });
    } finally {
      window.clearInterval(uploadTimerId);
      setIsSigning(false);
      setSignUploadProgress(null);
    }
  };

  return (
    <DesktopShell
      role="kepala"
      title="Tanda Tangan Digital"
      subtitle="Atur tanda tangan resmi Kepala PAUD dan setujui rapor siswa secara massal."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Panel 1: Pengaturan Tanda Tangan */}
        <Card className="rounded-[16px] p-4 sm:p-6 gap-4">
          <div className="flex items-center gap-2.5">
            <PenTool className="size-5 text-primary" />
            <h2 className="text-[16px] font-semibold text-[#1E2235]">
              Berkas Tanda Tangan Resmi
            </h2>
          </div>

          {fileError ? (
            <Alert title={fileError.title} description={fileError.description} />
          ) : null}

          <div
            className={`min-h-[190px] rounded-[14px] border-[1.5px] border-dashed flex flex-col items-center justify-center p-4 overflow-hidden transition-colors ${
              sigCompressFailed
                ? "border-destructive bg-[#FDECEC]/35"
                : isCompressingSig
                  ? "border-primary bg-secondary/45"
                  : "border-primary/40 bg-background"
            }`}
          >
            {isCompressingSig && sigCompressProgress ? (
              <div
                role="status"
                aria-live="polite"
                className="w-full max-w-[360px] flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Loader2 className="size-5 text-primary animate-spin shrink-0" />
                    <span className="text-[13px] font-semibold text-[#1E2235] truncate">
                      Mengompres {sigCompressProgress.fileName}
                    </span>
                  </div>
                  <Badge variant="outline" className="bg-card text-primary border-primary/25 shrink-0">
                    <Clock className="size-3" />
                    Estimasi ±{sigCompressProgress.remainingSec} dtk
                  </Badge>
                </div>
                <Progress value={sigCompressProgress.percent} className="bg-white" />
                <div className="flex items-center justify-between text-[11px] text-[#4E5368]">
                  <span className="truncate">{sigCompressProgress.stageLabel}</span>
                  <span className="font-semibold text-primary">
                    {sigCompressProgress.percent}%
                  </span>
                </div>
              </div>
            ) : sigCompressFailed ? (
              <div className="text-center flex flex-col items-center gap-1.5">
                <AlertTriangle className="size-7 text-destructive" />
                <p className="text-[14px] font-semibold text-destructive">
                  Gagal mengompres gambar tanda tangan
                </p>
                <p className="text-[12px] text-muted-foreground">
                  Klik tombol di bawah untuk memilih ulang berkas PNG atau JPG.
                </p>
              </div>
            ) : signatureUrl ? (
              <div className="flex flex-col items-center gap-2">
                <img
                  src={signatureUrl}
                  alt="Pratinjau tanda tangan Kepala PAUD"
                  className="max-h-[128px] object-contain"
                />
                {sigCompressedNote ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                    <Sparkles className="size-3" />
                    {sigCompressedNote}
                  </span>
                ) : null}
              </div>
            ) : (
              <div className="text-center flex flex-col items-center gap-1.5">
                <Upload className="size-7 text-primary" />
                <p className="text-[14px] font-semibold text-[#1E2235]">
                  Tanda tangan belum diatur
                </p>
                <p className="text-[12px] text-muted-foreground">
                  Unggah PNG transparan atau JPG · berkas besar otomatis dikompres
                </p>
              </div>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUpload}
            className="hidden"
          />

          <Button
            type="button"
            variant="outline"
            disabled={isCompressingSig || isSigning}
            leftIcon={
              isCompressingSig ? (
                <Loader2 className="size-4 animate-spin" />
              ) : sigCompressFailed ? (
                <RefreshCw className="size-4" />
              ) : undefined
            }
            onClick={() => fileRef.current?.click()}
          >
            {isCompressingSig
              ? `Mengompres (±${sigCompressProgress?.remainingSec ?? 1} dtk)...`
              : sigCompressFailed
                ? "Pilih Ulang Berkas Tanda Tangan"
                : signatureUrl
                  ? "Ganti Gambar Tanda Tangan"
                  : "Unggah Tanda Tangan"}
          </Button>
        </Card>

        {/* Panel 2: Pilih Rapor & Bubuhkan Massal */}
        <Card className="rounded-[16px] p-4 sm:p-6 gap-4">
          <h2 className="text-[16px] font-semibold text-[#1E2235]">
            Pilih Rapor untuk Ditandatangani &amp; Disetujui
          </h2>

          {signSuccess ? (
            <Alert variant="success" className="py-3 px-3.5">
              <CheckCircle2 className="size-4.5" />
              <AlertTitle className="text-[13px]">{signSuccess}</AlertTitle>
            </Alert>
          ) : null}

          {isSigning && signUploadProgress ? (
            <Card
              role="status"
              aria-live="polite"
              className="rounded-[12px] border-primary/35 bg-secondary/55 p-3 gap-2 shadow-none"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Loader2 className="size-4 text-primary animate-spin shrink-0" />
                  <span className="text-[13px] font-semibold text-[#1E2235] truncate">
                    Mengunggah &amp; menyetujui rapor...
                  </span>
                </div>
                <Badge variant="outline" className="bg-card text-primary border-primary/25 shrink-0">
                  <Clock className="size-3" />
                  {signUploadProgress.remainingSec > 0
                    ? `Estimasi ±${signUploadProgress.remainingSec} dtk`
                    : "Selesai"}
                </Badge>
              </div>
              <Progress value={signUploadProgress.percent} className="bg-white" />
              <div className="flex items-center justify-between text-[11px] text-[#4E5368]">
                <span className="truncate">{signUploadProgress.stageLabel}</span>
                <span className="font-semibold text-primary">
                  {signUploadProgress.percent}%
                </span>
              </div>
            </Card>
          ) : null}

          {anakList.length === 0 ? (
            <div className="py-9 text-center text-[14px] text-muted-foreground">
              Belum ada data anak terdaftar di database.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[280px] overflow-y-auto">
              {anakList.map((anak) => {
                const checked = selectedAnakIds.includes(anak.id);
                return (
                  <label
                    key={anak.id}
                    className="rounded-[12px] border border-border px-3.5 py-3 flex items-center gap-3 text-left hover:bg-background cursor-pointer select-none"
                  >
                    <Checkbox
                      checked={checked}
                      disabled={isSigning}
                      onCheckedChange={() => toggleAnak(anak.id)}
                    />
                    <div className="flex-1">
                      <p className="text-[14px] font-semibold text-[#1E2235]">
                        {anak.nama}
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        {anak.kelas} · Semester 1
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <Button
            type="button"
            disabled={isSigning || isCompressingSig || selectedAnakIds.length === 0}
            leftIcon={
              isSigning ? (
                <Loader2 className="size-[18px] animate-spin" />
              ) : undefined
            }
            onClick={handleBulkSign}
          >
            {isSigning
              ? signUploadProgress?.remainingSec
                ? `Mengunggah & Menyimpan (±${signUploadProgress.remainingSec} dtk)...`
                : "Mengunggah & Menyimpan..."
              : `Bubuhkan Tanda Tangan (${selectedAnakIds.length} Rapor)`}
          </Button>
        </Card>
      </div>
    </DesktopShell>
  );
}
