"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Trash2 } from "lucide-react";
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

  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    sizeMb: string;
    compressedNote?: string;
    previewUrl?: string;
    rawFile?: File;
    status: "ready" | "too-large" | "unsupported";
  } | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorAlert, setErrorAlert] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const [judulError, setJudulError] = useState("");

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

    // Khusus Gambar: foto di atas 5 MB (atau > 2 MB) tidak ditolak, melainkan otomatis dikompres ke 500 KB - 2 MB kualitas HD
    setIsCompressing(true);
    try {
      const compressed = await compressImageSmart(file);
      const previewUrl = URL.createObjectURL(compressed.file);

      setSelectedFile({
        name: compressed.file.name,
        sizeMb: compressed.finalSizeLabel,
        compressedNote: compressed.wasCompressed
          ? `Dikompres otomatis dari ${compressed.originalSizeLabel} (Kualitas HD terjaga)`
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
    } catch {
      setErrorAlert({
        title: "Gagal memproses foto",
        description:
          "Format foto kamera ini tidak dapat dibaca oleh browser. Coba gunakan foto berformat JPG atau PNG.",
      });
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJudulError("");
    setErrorAlert(null);

    if (isCompressing) return;

    if (!selectedFile || selectedFile.status !== "ready") {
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

    setIsUploading(true);
    try {
      const cleanTanggal = tanggalKarya.trim() || getWibIsoDate();
      const cleanWaktu = waktuKarya.trim() || "09:00";
      const tanggalUnggahIso = `${cleanTanggal}T${cleanWaktu}:00+07:00`;
      const formattedLabel =
        formatIsoDateToId(cleanTanggal) || getWibDateShort();
      const onlineNow =
        typeof navigator === "undefined" ? true : navigator.onLine;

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

      // Jika sedang online tetapi server menolak unggahan, tampilkan pesan jelas agar guru tahu penyebabnya
      if (onlineNow && !result.synced && result.errorMessage) {
        setErrorAlert({
          title: "Unggahan ke server belum berhasil",
          description: result.errorMessage,
        });
        return;
      }

      const savedKarya: HasilKaryaItem = {
        ...newKarya,
        id: result.id ?? newKarya.id,
        previewUrl: result.signedUrl ?? newKarya.previewUrl,
        synced: result.synced,
      };

      const existing = loadKaryaList();
      saveKaryaList([savedKarya, ...existing]);
      router.push("/catatan?tab=karya&tersimpan=karya");
    } finally {
      setIsUploading(false);
    }
  };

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
            onClick={() => setShowAnakPicker(true)}
          />

          <div className="grid grid-cols-2 gap-[12px]">
            <Input
              label="Tanggal karya"
              type="date"
              value={tanggalKarya}
              onChange={(e) => setTanggalKarya(e.target.value)}
            />
            <Input
              label="Waktu"
              type="time"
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
            disabled={isCompressing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-[16px] border-[1.5px] border-dashed border-[#4E61F6]/50 bg-[#EEF0FE]/45 px-[16px] py-[22px] flex flex-col items-center justify-center gap-[6px] hover:bg-[#EEF0FE]/80 transition-colors cursor-pointer disabled:opacity-60"
          >
            <img src="/icons/cloud-upload.svg" alt="" width={32} height={32} />
            <span className="text-[15px] font-semibold leading-[22px] text-[#1E2235]">
              {isCompressing
                ? "Mengoptimalkan foto resolusi tinggi..."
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

          {/* File terpilih / status */}
          {selectedFile ? (
            <div
              className={`bg-white border rounded-[14px] p-[12px] flex items-center gap-[12px] ${
                selectedFile.status === "ready"
                  ? "border-[#E6E8EE]"
                  : "border-[#EE443F]"
              }`}
            >
              <div
                className={`size-[46px] rounded-[10px] overflow-hidden flex items-center justify-center shrink-0 ${
                  selectedFile.status === "ready" ? "bg-[#EEF0FE]" : "bg-[#FDECEC]"
                }`}
              >
                {selectedFile.previewUrl ? (
                  <img
                    src={selectedFile.previewUrl}
                    alt=""
                    className="size-full object-cover"
                  />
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
                    selectedFile.status === "ready"
                      ? "text-[#2B8A44]"
                      : "text-[#EE443F]"
                  }`}
                >
                  {selectedFile.sizeMb} ·{" "}
                  {selectedFile.status === "ready"
                    ? "Siap diunggah"
                    : selectedFile.status === "too-large"
                      ? "Terlalu besar"
                      : "Format tidak didukung"}
                </p>
                {selectedFile.compressedNote ? (
                  <p className="text-[11px] text-[#4E61F6] font-medium flex items-center gap-[4px] mt-[2px]">
                    <Sparkles className="size-[12px] shrink-0" />
                    <span className="truncate">{selectedFile.compressedNote}</span>
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setErrorAlert(null);
                }}
                aria-label="Hapus file"
                className="p-[6px] text-[#6B7085] hover:text-[#EE443F] cursor-pointer"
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
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
          />
        </div>

        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
          <Button type="submit" disabled={isUploading || isCompressing}>
            {isCompressing
              ? "Mengoptimalkan Foto..."
              : isUploading
                ? "Mengunggah..."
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
