"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { KartuAnak } from "@/components/ui/KartuAnak";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  CAPAIAN_OPTIONS,
  loadAnakList,
  loadIndikatorList,
  loadKegiatanList,
  loadObservasiList,
  saveObservasiList,
  type AnakItem,
  type CapaianCode,
  type IndikatorItem,
  type KegiatanItem,
  type ObservasiItem,
} from "@/lib/data/guruStore";
import {
  hydrateGuruDataFromSupabase,
  syncObservasiToSupabase,
} from "@/lib/supabase/syncService";
import {
  formatIsoDateToId,
  getWibDateShort,
  getWibHtmlTime,
  getWibIsoDate,
} from "@/lib/utils/wibDate";

function CatatObservasiContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [indikatorList, setIndikatorList] = useState<IndikatorItem[]>(() =>
    loadIndikatorList()
  );
  const [kegiatan, setKegiatan] = useState<KegiatanItem | null>(() => {
    const list = loadKegiatanList();
    const kegId = searchParams.get("kegiatan");
    return list.find((k) => k.id === kegId) ?? list[0] ?? null;
  });
  const [selectedAnakId, setSelectedAnakId] = useState<number>(() => {
    const list = loadAnakList();
    const anakParam = Number(searchParams.get("anak"));
    return anakParam && list.some((a) => a.id === anakParam)
      ? anakParam
      : (list[0]?.id ?? 0);
  });
  const [tanggalObs, setTanggalObs] = useState("2026-01-01");
  const [waktuObs, setWaktuObs] = useState("08:00");
  const [showAnakPicker, setShowAnakPicker] = useState(false);
  const [indikatorId, setIndikatorId] = useState<number>(
    () => loadIndikatorList()[0]?.id ?? 1
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      const now = new Date();
      setTanggalObs(getWibIsoDate(now));
      setWaktuObs(getWibHtmlTime(now));
    }, 0);

    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const freshAnak = loadAnakList();
          const freshInd = loadIndikatorList();
          setAnakList(freshAnak);
          setIndikatorList(freshInd);
          setIndikatorId((prev) =>
            freshInd.some((i) => i.id === prev) ? prev : (freshInd[0]?.id ?? 1)
          );
          setSelectedAnakId((prev) =>
            prev && freshAnak.some((a) => a.id === prev)
              ? prev
              : (freshAnak[0]?.id ?? 0)
          );
          const kegList = loadKegiatanList();
          const kegId = searchParams.get("kegiatan");
          setKegiatan(kegList.find((k) => k.id === kegId) ?? kegList[0] ?? null);
        }
      })
      .catch(() => {});

    return () => window.clearTimeout(t);
  }, [searchParams]);
  const [capaian, setCapaian] = useState<CapaianCode | null>("BSH");
  const [catatan, setCatatan] = useState("");
  const [capaianError, setCapaianError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedAnak: AnakItem = anakList.find((a) => a.id === selectedAnakId) ??
    anakList[0] ?? {
      id: 0,
      inisial: "—",
      nama: "Belum ada data anak",
      kelas: "Tambahkan anak di Operator CMS",
      usia: "-",
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setCapaianError("");

    if (selectedAnak.id === 0) {
      setCapaianError("Belum ada data anak. Tambahkan data anak di CMS Operator terlebih dahulu.");
      return;
    }

    // Layar 2.6 Capaian belum dipilih
    if (!capaian) {
      setCapaianError("Pilih salah satu capaian perkembangan (BB, MB, BSH, atau BSB).");
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanTanggal = tanggalObs.trim() || getWibIsoDate();
      const cleanWaktu = waktuObs.trim() || "08:00";
      const timeLabel = cleanWaktu.replace(":", ".");
      const tanggalObservasiIso = `${cleanTanggal}T${cleanWaktu}:00+07:00`;

      const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
      const newObs: ObservasiItem = {
        id: `obs-${Date.now()}`,
        kegiatanId: kegiatan?.id ?? "keg-1",
        anakId: selectedAnak.id,
        indikatorId,
        capaian,
        catatan: catatan.trim(),
        createdAt: timeLabel,
        synced: isOnline,
      };

      const result = await syncObservasiToSupabase(newObs, tanggalObservasiIso);
      const savedObs: ObservasiItem = { ...newObs, synced: result.synced };
      const existing = loadObservasiList();
      saveObservasiList([savedObs, ...existing]);

      router.push("/kegiatan?tersimpan=observasi");
    } catch (err) {
      setCapaianError(
        err instanceof Error && err.message
          ? err.message
          : "Gagal menyimpan observasi. Silakan coba lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MobileShell>
      {/* Header */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[8px]">
        <Link
          href={kegiatan ? `/kegiatan/${kegiatan.id}` : "/beranda"}
          aria-label="Kembali"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 hover:bg-[#F7F8FA]"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
        </Link>
        <div className="flex-1 min-w-0 flex flex-col">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
            Catat Observasi
          </h1>
          <p className="text-[14px] leading-[20px] text-[#646464] truncate">
            {kegiatan
              ? `${kegiatan.judul} · ${formatIsoDateToId(tanggalObs) || getWibDateShort()}`
              : `Observasi Harian · ${formatIsoDateToId(tanggalObs) || getWibDateShort()}`}
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[20px] flex flex-col gap-[12px]">
          {/* Anak */}
          <label className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E]">
            Anak
          </label>
          <KartuAnak
            inisial={selectedAnak.inisial}
            nama={selectedAnak.nama}
            keterangan={`${selectedAnak.kelas} · ${selectedAnak.usia}`}
            onClick={() => setShowAnakPicker(true)}
          />

          {/* Tanggal & Waktu Observasi */}
          <div className="grid grid-cols-2 gap-[12px]">
            <Input
              label="Tanggal"
              type="date"
              value={tanggalObs}
              onChange={(e) => setTanggalObs(e.target.value)}
            />
            <Input
              label="Waktu"
              type="time"
              value={waktuObs}
              onChange={(e) => setWaktuObs(e.target.value)}
            />
          </div>

          {/* Indikator */}
          <label
            htmlFor="indikator-select"
            className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E] pt-[2px]"
          >
            Indikator
          </label>
          <div className="relative">
            <select
              id="indikator-select"
              value={indikatorId}
              onChange={(e) => setIndikatorId(Number(e.target.value))}
              className="w-full appearance-none rounded-[12px] border-[1.5px] border-[#E5E7EA] bg-white px-[12px] py-[12px] pr-[40px] text-[16px] leading-[24px] text-[#131927] focus:border-[#4E61F6] focus:outline-none"
            >
              {indikatorList.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {ind.label}
                </option>
              ))}
            </select>
            <img
              src="/icons/nav-arrow-down.svg"
              alt=""
              width={24}
              height={24}
              className="pointer-events-none absolute right-[12px] top-1/2 -translate-y-1/2 size-[24px]"
            />
          </div>

          {/* Capaian */}
          <div className="flex items-center justify-between pt-[4px]">
            <span className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
              Capaian
            </span>
            {capaian ? (
              <button
                type="button"
                onClick={() => setCapaian(null)}
                className="text-[12px] font-medium text-[#646464] hover:text-[#4E61F6] cursor-pointer"
              >
                Reset
              </button>
            ) : null}
          </div>

          {capaianError ? (
            <p role="alert" className="text-[14px] leading-[20px] text-[#EE443F]">
              {capaianError}
            </p>
          ) : null}

          <div className="flex flex-col gap-[10px]">
            {CAPAIAN_OPTIONS.map((opt) => {
              const isSelected = capaian === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    setCapaian(opt.code);
                    if (capaianError) setCapaianError("");
                  }}
                  className={`w-full rounded-[12px] px-[14px] py-[12px] flex items-center gap-[12px] text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#EEF0FE] border-[1.5px] border-[#4E61F6]"
                      : "bg-white border border-[#E6E8EE] hover:border-[#4E61F6]/40"
                  }`}
                >
                  <span
                    className={`size-[24px] rounded-full border-[1.5px] border-[#4E61F6] flex items-center justify-center shrink-0 ${
                      isSelected ? "bg-white" : "bg-transparent"
                    }`}
                  >
                    {isSelected ? (
                      <span className="size-[12px] rounded-full bg-[#4E61F6]" />
                    ) : null}
                  </span>
                  <div className="flex items-baseline gap-[6px] min-w-0">
                    <span className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E] shrink-0">
                      {opt.code}
                    </span>
                    <span className="text-[16px] leading-[24px] text-[#646464] truncate">
                      {opt.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Catatan (opsional) */}
          <div className="flex flex-col gap-[8px] pt-[4px]">
            <label
              htmlFor="catatan-observasi"
              className="text-[16px] font-medium leading-[24px] text-[#131927]"
            >
              Catatan (opsional)
            </label>
            <textarea
              id="catatan-observasi"
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Alya menyebut merah, kuning, dan biru tanpa bantuan."
              className="w-full rounded-[12px] border-[1.5px] border-[#E5E7EA] bg-transparent p-[12px] text-[16px] leading-[24px] text-[#131927] placeholder:text-[#9EA2AE] focus:border-[#4E61F6] focus:bg-white focus:outline-none resize-none"
            />
          </div>
        </div>

        {/* Sticky White Footer */}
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
            {isSubmitting ? "Menyimpan Observasi..." : "Simpan Observasi"}
          </Button>
        </footer>
      </form>

      {/* Bottom Sheet Pilih Anak */}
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

export default function CatatObservasiPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat form observasi...
          </div>
        </MobileShell>
      }
    >
      <CatatObservasiContent />
    </Suspense>
  );
}
