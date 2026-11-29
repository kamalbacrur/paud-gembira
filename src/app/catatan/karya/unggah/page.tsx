"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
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

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"];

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
    previewUrl?: string;
    rawFile?: File;
    status: "ready" | "too-large" | "unsupported";
  } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorAlert, setErrorAlert] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const [judulError, setJudulError] = useState("");

  const selectedAnak: AnakItem = anakList.find((a) => a.id === selectedAnakId) ??
    anakList[0] ?? {
      id: 0,
      inisial: "—",
      nama: "Belum ada data anak",
      kelas: "Tambahkan anak di Operator CMS",
      usia: "-",
    };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorAlert(null);
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1).replace(".", ",");

    // Layar 3.14 Format file tidak didukung
    if (!ALLOWED_TYPES.includes(file.type)) {
      setSelectedFile({
        name: file.name,
        sizeMb: `${sizeMb} MB`,
        status: "unsupported",
      });
      setErrorAlert({
        title: "Format file belum didukung",
        description:
          "Pilih foto JPG, PNG, atau dokumen PDF agar bisa disimpan dengan rapi.",
      });
      return;
    }

    // Layar 3.4 Ukuran file terlalu besar
    if (file.size > MAX_BYTES) {
      setSelectedFile({
        name: file.name,
        sizeMb: `${sizeMb} MB`,
        status: "too-large",
      });
      setErrorAlert({
        title: "Ukuran file terlalu besar",
        description: "Maksimal ukuran file 5 MB. Coba kecilkan foto, lalu unggah lagi.",
      });
      return;
    }

    const previewUrl = file.type.startsWith("image/")
      ? URL.createObjectURL(file)
      : undefined;

    setSelectedFile({
      name: file.name,
      sizeMb: `${sizeMb} MB`,
      previewUrl,
      rawFile: file,
      status: "ready",
    });

    if (!judulKarya.trim()) {
      setJudulKarya(file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJudulError("");

    if (!selectedFile || selectedFile.status !== "ready") {
      setErrorAlert({
        title: "Foto karya belum dipilih",
        description: "Pilih foto JPG, PNG, atau PDF maksimal 5 MB terlebih dahulu.",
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
        synced: typeof navigator === "undefined" ? true : navigator.onLine,
      };

      const result = await syncHasilKaryaToSupabase(
        newKarya,
        selectedFile.rawFile,
        tanggalUnggahIso
      );
      const savedKarya: HasilKaryaItem = {
        ...newKarya,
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
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-[16px] border-[1.5px] border-dashed border-[#4E61F6]/50 bg-[#EEF0FE]/45 px-[16px] py-[22px] flex flex-col items-center justify-center gap-[6px] hover:bg-[#EEF0FE]/80 transition-colors cursor-pointer"
          >
            <img src="/icons/cloud-upload.svg" alt="" width={32} height={32} />
            <span className="text-[15px] font-semibold leading-[22px] text-[#1E2235]">
              Ketuk untuk ambil foto atau pilih file
            </span>
            <span className="text-[13px] leading-[18px] text-[#6B7085]">
              JPG, PNG, atau PDF · maksimal 5 MB
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* File terpilih / status error 3.4 & 3.14 */}
          {selectedFile ? (
            <div
              className={`bg-white border rounded-[14px] p-[12px] flex items-center gap-[12px] ${
                selectedFile.status === "ready"
                  ? "border-[#E6E8EE]"
                  : "border-[#EE443F]"
              }`}
            >
              <div
                className={`size-[44px] rounded-[10px] overflow-hidden flex items-center justify-center shrink-0 ${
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
                  className={`text-[12px] ${
                    selectedFile.status === "ready"
                      ? "text-[#43B75D]"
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
          <Button type="submit" disabled={isUploading}>
            {isUploading ? "Mengunggah..." : "Unggah Karya"}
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
              Pilih anak Kelas A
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
