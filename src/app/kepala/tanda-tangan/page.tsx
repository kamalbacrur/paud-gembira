"use client";

import { useRef, useState } from "react";
import { Check, CheckCircle2, PenTool, Upload } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { ANAK_KELAS_A } from "@/lib/data/guruStore";

export default function KepalaTandaTanganPage() {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedAnakIds, setSelectedAnakIds] = useState<number[]>([1, 4]);
  const [isSigning, setIsSigning] = useState(false);
  const [signSuccess, setSignSuccess] = useState<string | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);

    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setFileError(
        "File tanda tangan harus berformat PNG atau JPG dengan ukuran maksimal 2 MB."
      );
      return;
    }

    setSignatureUrl(URL.createObjectURL(file));
  };

  const toggleAnak = (id: number) => {
    setSelectedAnakIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkSign = async () => {
    if (!signatureUrl) {
      setFileError("Unggah gambar tanda tangan terlebih dahulu sebelum membubuhkan ke rapor.");
      return;
    }
    setIsSigning(true);
    setSignSuccess(null);
    await new Promise((r) => setTimeout(r, 900));
    setIsSigning(false);
    setSignSuccess(
      `Tanda tangan digital berhasil dibubuhkan ke ${selectedAnakIds.length} rapor PDF.`
    );
  };

  return (
    <DesktopShell
      role="kepala"
      title="Tanda Tangan Digital"
      subtitle="Atur tanda tangan resmi Kepala PAUD dan bubuhkan ke rapor yang telah disetujui."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[24px]">
        {/* Panel 1: Pengaturan Tanda Tangan (7.23 - 7.28) */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] flex flex-col gap-[16px]">
          <div className="flex items-center gap-[10px]">
            <PenTool className="size-[20px] text-[#4E61F6]" />
            <h2 className="text-[16px] font-semibold text-[#1E2235]">
              Berkas Tanda Tangan Resmi
            </h2>
          </div>

          {fileError ? (
            <Alert title="File tanda tangan tidak valid" description={fileError} />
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

          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
            {signatureUrl ? "Ganti Gambar Tanda Tangan" : "Unggah Tanda Tangan"}
          </Button>
        </section>

        {/* Panel 2: Pilih Rapor & Bubuhkan Massal (7.29 - 7.32) */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] flex flex-col gap-[16px]">
          <h2 className="text-[16px] font-semibold text-[#1E2235]">
            Pilih Rapor untuk Ditandatangani
          </h2>

          {signSuccess ? (
            <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] p-[12px] flex items-center gap-[8px] text-[13px] font-semibold text-[#131927]">
              <CheckCircle2 className="size-[18px] text-[#2B8A44] shrink-0" />
              <span>{signSuccess}</span>
            </div>
          ) : null}

          <div className="flex flex-col gap-[10px]">
            {ANAK_KELAS_A.slice(0, 4).map((anak) => {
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
                    {checked ? <Check className="size-[14px] stroke-[2.5]" /> : null}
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

          <Button
            type="button"
            disabled={isSigning || selectedAnakIds.length === 0}
            onClick={handleBulkSign}
          >
            {isSigning
              ? "Sedang membubuhkan tanda tangan..."
              : `Bubuhkan Tanda Tangan (${selectedAnakIds.length} Rapor)`}
          </Button>
        </section>
      </div>
    </DesktopShell>
  );
}
