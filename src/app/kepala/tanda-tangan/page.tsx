"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, PenTool, Upload } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { loadAnakList, type AnakItem } from "@/lib/data/guruStore";
import {
  hydrateGuruDataFromSupabase,
  uploadSignatureAndBulkSignRapor,
} from "@/lib/supabase/syncService";
import { compressImageSmart, detectFileKind } from "@/lib/utils/imageCompressor";

export default function KepalaTandaTanganPage() {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedAnakIds, setSelectedAnakIds] = useState<number[]>([]);
  const [isSigning, setIsSigning] = useState(false);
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

    if (detectFileKind(file) !== "image") {
      setFileError(
        "File tanda tangan harus berformat gambar (PNG transparan atau JPG)."
      );
      return;
    }

    try {
      const compressed = await compressImageSmart(file, {
        preserveTransparency: true,
        maxBytes: 1.5 * 1024 * 1024,
        triggerAboveBytes: 1.5 * 1024 * 1024,
      });
      setSignatureFile(compressed.file);
      setSignatureUrl(URL.createObjectURL(compressed.file));
    } catch {
      setFileError("Gagal membaca gambar tanda tangan. Gunakan format PNG atau JPG.");
    }
  };

  const toggleAnak = (id: number) => {
    setSelectedAnakIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkSign = async () => {
    if (!signatureUrl) {
      setFileError(
        "Unggah gambar tanda tangan terlebih dahulu sebelum membubuhkan ke rapor."
      );
      return;
    }
    setIsSigning(true);
    setSignSuccess(null);
    setFileError(null);

    try {
      const res = await uploadSignatureAndBulkSignRapor(
        signatureFile,
        selectedAnakIds
      );
      if (!res.synced) {
        setFileError(
          res.errorMessage ?? "Gagal menyimpan persetujuan rapor ke Supabase."
        );
        return;
      }
      if (res.signedUrl) {
        setSignatureUrl(res.signedUrl);
      }
      await hydrateGuruDataFromSupabase();
      setSignSuccess(
        `Tanda tangan digital berhasil disimpan & ${selectedAnakIds.length} rapor telah disetujui di database.`
      );
    } finally {
      setIsSigning(false);
    }
  };

  return (
    <DesktopShell
      role="kepala"
      title="Tanda Tangan Digital"
      subtitle="Atur tanda tangan resmi Kepala PAUD dan setujui rapor siswa secara massal."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[24px]">
        {/* Panel 1: Pengaturan Tanda Tangan */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] flex flex-col gap-[16px]">
          <div className="flex items-center gap-[10px]">
            <PenTool className="size-[20px] text-[#4E61F6]" />
            <h2 className="text-[16px] font-semibold text-[#1E2235]">
              Berkas Tanda Tangan Resmi
            </h2>
          </div>

          {fileError ? (
            <Alert title="Perhatian" description={fileError} />
          ) : null}

          <div className="h-[180px] rounded-[14px] border-[1.5px] border-dashed border-[#4E61F6]/40 bg-[#F7F8FA] flex flex-col items-center justify-center p-[16px] overflow-hidden">
            {signatureUrl ? (
              <img
                src={signatureUrl}
                alt="Pratinjau tanda tangan Kepala PAUD"
                className="max-h-[140px] object-contain"
              />
            ) : (
              <div className="text-center flex flex-col items-center gap-[6px]">
                <Upload className="size-[28px] text-[#4E61F6]" />
                <p className="text-[14px] font-semibold text-[#1E2235]">
                  Tanda tangan belum diatur
                </p>
                <p className="text-[12px] text-[#6B7085]">
                  Unggah PNG transparan atau JPG · maks. 2 MB
                </p>
              </div>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleUpload}
            className="hidden"
          />

          <Button
            type="button"
            variant="outline"
            onClick={() => fileRef.current?.click()}
          >
            {signatureUrl ? "Ganti Gambar Tanda Tangan" : "Unggah Tanda Tangan"}
          </Button>
        </section>

        {/* Panel 2: Pilih Rapor & Bubuhkan Massal */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] flex flex-col gap-[16px]">
          <h2 className="text-[16px] font-semibold text-[#1E2235]">
            Pilih Rapor untuk Ditandatangani &amp; Disetujui
          </h2>

          {signSuccess ? (
            <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] p-[12px] flex items-center gap-[8px] text-[13px] font-semibold text-[#131927]">
              <CheckCircle2 className="size-[18px] text-[#2B8A44] shrink-0" />
              <span>{signSuccess}</span>
            </div>
          ) : null}

          {anakList.length === 0 ? (
            <div className="py-[36px] text-center text-[14px] text-[#6B7085]">
              Belum ada data anak terdaftar di database.
            </div>
          ) : (
            <div className="flex flex-col gap-[10px] max-h-[280px] overflow-y-auto">
              {anakList.map((anak) => {
                const checked = selectedAnakIds.includes(anak.id);
                return (
                  <button
                    key={anak.id}
                    type="button"
                    onClick={() => toggleAnak(anak.id)}
                    className="rounded-[12px] border border-[#E6E8EE] px-[14px] py-[12px] flex items-center gap-[12px] text-left hover:bg-[#F7F8FA] cursor-pointer"
                  >
                    <span
                      className={`size-[22px] rounded-[6px] flex items-center justify-center shrink-0 ${
                        checked
                          ? "bg-[#4E61F6] text-white"
                          : "border-[1.5px] border-[#E5E7EA]"
                      }`}
                    >
                      {checked ? (
                        <Check className="size-[14px] stroke-[2.5]" />
                      ) : null}
                    </span>
                    <div className="flex-1">
                      <p className="text-[14px] font-semibold text-[#1E2235]">
                        {anak.nama}
                      </p>
                      <p className="text-[12px] text-[#6B7085]">
                        {anak.kelas} · Semester 1
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <Button
            type="button"
            disabled={isSigning || selectedAnakIds.length === 0}
            onClick={handleBulkSign}
          >
            {isSigning
              ? "Menyimpan ke Database..."
              : `Bubuhkan Tanda Tangan (${selectedAnakIds.length} Rapor)`}
          </Button>
        </section>
      </div>
    </DesktopShell>
  );
}
