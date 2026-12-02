"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Info, Loader2 } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { KartuAnak } from "@/components/ui/KartuAnak";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import {
  ASPEK_LIST,
  loadAnakList,
  loadAnekdotList,
  saveAnekdotList,
  type AnakItem,
  type AnekdotItem,
} from "@/lib/data/guruStore";
import {
  hydrateGuruDataFromSupabase,
  syncAnekdotToSupabase,
} from "@/lib/supabase/syncService";
import {
  formatIsoDateToId,
  getWibDateShort,
  getWibHtmlTime,
  getWibIsoDate,
} from "@/lib/utils/wibDate";
import { loadActiveUserProfile } from "@/lib/auth/sessionProfile";

export default function TambahAnekdotPage() {
  const router = useRouter();

  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [selectedAnakId, setSelectedAnakId] = useState<number>(
    () => loadAnakList()[0]?.id ?? 0
  );
  const [showAnakPicker, setShowAnakPicker] = useState(false);
  const [tanggal, setTanggal] = useState("2026-01-01");
  const [waktu, setWaktu] = useState("08:00");
  const [tempat, setTempat] = useState("Sentra balok");
  const [uraian, setUraian] = useState("");
  const [tindakLanjut, setTindakLanjut] = useState("");
  const [selectedAspek, setSelectedAspek] = useState<string[]>([
    "Sosial Emosional",
  ]);
  const [uraianError, setUraianError] = useState("");
  const [submitAlert, setSubmitAlert] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const now = new Date();
      setTanggal(getWibIsoDate(now));
      setWaktu(getWibHtmlTime(now));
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

  const selectedAnak: AnakItem = anakList.find((a) => a.id === selectedAnakId) ??
    anakList[0] ?? {
      id: 0,
      inisial: "—",
      nama: "Belum ada data anak",
      kelas: "Tambahkan anak di Operator CMS",
      usia: "-",
    };

  const isDirty = uraian.trim().length > 0 || tindakLanjut.trim().length > 0;

  const handleBack = () => {
    if (isDirty) {
      setShowExitDialog(true);
      return;
    }
    router.push("/catatan?tab=anekdot");
  };

  const toggleAspek = (aspek: string) => {
    setSelectedAspek((prev) =>
      prev.includes(aspek)
        ? prev.length > 1
          ? prev.filter((a) => a !== aspek)
          : prev
        : [...prev, aspek]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setUraianError("");
    setSubmitAlert(null);

    // Layar 3.10 Isi catatan masih kosong
    if (!uraian.trim()) {
      setUraianError("Uraian kejadian belum diisi. Tulis singkat apa yang terjadi.");
      return;
    }

    if (selectedAnak.id === 0) {
      setUraianError("Belum ada data anak. Tambahkan data anak di CMS Operator terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
      const activeUser = loadActiveUserProfile("guru");
      const waktuDisplay = (waktu.trim() || "08:00").replace(":", ".");
      const tanggalIso = tanggal.trim() || getWibIsoDate();
      const newItem: AnekdotItem = {
        id: `ank-${Date.now()}`,
        anakId: selectedAnak.id,
        tanggal: tanggalIso,
        waktu: waktuDisplay,
        waktuLabel: `${formatIsoDateToId(tanggalIso)} · ${waktuDisplay}`,
        tempat: tempat.trim() || activeUser.kelas,
        uraianKejadian: uraian.trim(),
        analisisGuru:
          tindakLanjut.trim() || "Amati perkembangan perilaku ini pada kegiatan berikutnya.",
        aspekTags: selectedAspek,
        updatedBy: activeUser.nama,
        updatedAtLabel: `${getWibDateShort()}, ${waktuDisplay}`,
        synced: isOnline,
      };

      const result = await syncAnekdotToSupabase(newItem);
      const savedItem: AnekdotItem = {
        ...newItem,
        id: result.id ?? newItem.id,
        synced: result.synced,
      };
      const existing = loadAnekdotList();
      saveAnekdotList([savedItem, ...existing]);

      router.push("/catatan?tab=anekdot&tersimpan=anekdot");
    } catch (err) {
      setSubmitAlert(
        err instanceof Error && err.message
          ? err.message
          : "Gagal menyimpan catatan anekdot. Silakan coba lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MobileShell>
      {/* Header 3.1 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[8px]">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Kembali"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 hover:bg-[#F7F8FA] cursor-pointer"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
        </button>
        <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
          Catat Anekdot
        </h1>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[20px] flex flex-col gap-[12px]">
          {submitAlert ? (
            <Alert title="Gagal menyimpan catatan" description={submitAlert} />
          ) : null}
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
              label="Tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
            />
            <Input
              label="Waktu"
              type="time"
              value={waktu}
              onChange={(e) => setWaktu(e.target.value)}
            />
          </div>

          <Input
            label="Tempat"
            placeholder="Contoh: Area makan, Sentra balok"
            value={tempat}
            onChange={(e) => setTempat(e.target.value)}
          />

          {/* Uraian kejadian dengan penghitung 500 karakter */}
          <div className="flex flex-col gap-[8px]">
            <label
              htmlFor="uraian-kejadian"
              className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E]"
            >
              Uraian kejadian
            </label>
            <div
              className={`rounded-[12px] border-[1.5px] bg-white p-[14px] flex flex-col gap-[8px] ${
                uraianError ? "border-[#EE443F]" : "border-[#E5E7EA] focus-within:border-[#4E61F6]"
              }`}
            >
              <textarea
                id="uraian-kejadian"
                rows={4}
                maxLength={500}
                value={uraian}
                onChange={(e) => {
                  setUraian(e.target.value);
                  if (uraianError) setUraianError("");
                }}
                placeholder="Bima menangis setelah balok menaranya disenggol teman. Ia lalu duduk di pojok dan mau bermain lagi setelah ditemani guru selama ±5 menit."
                className="w-full bg-transparent text-[15px] leading-[22px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none resize-none"
              />
              <span className="text-[12px] leading-[16px] text-[#6B7085] text-right">
                {uraian.length}/500
              </span>
            </div>
            {uraianError ? (
              <p role="alert" className="text-[14px] leading-[20px] text-[#EE443F]">
                {uraianError}
              </p>
            ) : null}
          </div>

          {/* Panduan penulisan anekdot dari Figma 3.1 */}
          <div className="rounded-[12px] bg-[#EEF0FE] p-[14px] flex items-start gap-[10px]">
            <Info className="size-[18px] text-[#4E61F6] shrink-0 mt-[2px]" />
            <p className="text-[13px] leading-[18px] text-[#1E2235]">
              Tulis yang terlihat, bukan tafsiran. Misalnya &ldquo;Bima menangis setelah
              baloknya disenggol&rdquo;, bukan &ldquo;Bima cengeng&rdquo;.
            </p>
          </div>

          {/* Aspek Terkait */}
          <div className="flex flex-col gap-[8px]">
            <span className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E]">
              Aspek perkembangan
            </span>
            <div className="flex flex-wrap gap-[8px]">
              {ASPEK_LIST.map((aspek) => {
                const active = selectedAspek.includes(aspek);
                return (
                  <button
                    key={aspek}
                    type="button"
                    onClick={() => toggleAspek(aspek)}
                    className={`h-[30px] px-[12px] rounded-[8px] text-[12px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#4E61F6] text-white"
                        : "bg-white border border-[#E6E8EE] text-[#646464]"
                    }`}
                  >
                    {aspek}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Tindak lanjut (opsional)"
            placeholder="Contoh: Beri pujian spesifik dan ajak jadi teman penolong"
            value={tindakLanjut}
            onChange={(e) => setTindakLanjut(e.target.value)}
          />
        </div>

        {/* Sticky Footer */}
        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
          <Button
            type="submit"
            disabled={isSubmitting}
            leftIcon={
              isSubmitting ? (
                <Loader2 className="size-[18px] animate-spin" />
              ) : undefined
            }
          >
            {isSubmitting ? "Menyimpan Catatan..." : "Simpan Catatan"}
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

      {/* Layar 3.11 PopUp Keluar tanpa menyimpan? */}
      {showExitDialog ? (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center px-[20px] bg-[rgba(14,16,32,0.45)]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full rounded-[20px] bg-white p-[20px] flex flex-col gap-[12px]">
            <h3 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
              Keluar tanpa menyimpan?
            </h3>
            <p className="text-[14px] leading-[20px] text-[#6B7085]">
              Catatan anekdot yang sedang ditulis belum tersimpan dan akan hilang jika
              keluar sekarang.
            </p>
            <div className="flex flex-col gap-[10px] pt-[4px]">
              <Button type="button" onClick={() => setShowExitDialog(false)}>
                Lanjut Menulis
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/catatan?tab=anekdot")}
              >
                Keluar
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </MobileShell>
  );
}
