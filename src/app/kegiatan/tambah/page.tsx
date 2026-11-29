"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  loadAnakList,
  loadKegiatanList,
  saveKegiatanList,
  type AnakItem,
  type KegiatanItem,
} from "@/lib/data/guruStore";
import {
  hydrateGuruDataFromSupabase,
  syncKegiatanToSupabase,
} from "@/lib/supabase/syncService";
import { getWibIsoDate } from "@/lib/utils/wibDate";

export default function TambahKegiatanPage() {
  const router = useRouter();

  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [judul, setJudul] = useState("");
  const [tema, setTema] = useState("");
  const [tanggal, setTanggal] = useState("2026-01-01");
  const [waktuMulai, setWaktuMulai] = useState("08:00");
  const [waktuSelesai, setWaktuSelesai] = useState("09:00");
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    loadAnakList().map((a) => a.id)
  );
  const [showAllAnak, setShowAllAnak] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTanggal(getWibIsoDate(new Date()));
    }, 0);

    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const fresh = loadAnakList();
          setAnakList(fresh);
          setSelectedIds((prev) =>
            prev.length === 0 ? fresh.map((a) => a.id) : prev
          );
        }
      })
      .catch(() => {});

    return () => window.clearTimeout(t);
  }, []);

  const [judulError, setJudulError] = useState("");
  const [temaError, setTemaError] = useState("");
  const [pesertaError, setPesertaError] = useState("");

  const allSelected =
    anakList.length > 0 && selectedIds.length === anakList.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(anakList.map((a) => a.id));
      setPesertaError("");
    }
  };

  const toggleAnak = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (pesertaError) setPesertaError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJudulError("");
    setTemaError("");
    setPesertaError("");

    let hasError = false;
    if (!judul.trim()) {
      setJudulError("Judul kegiatan belum diisi");
      hasError = true;
    }
    if (!tema.trim()) {
      setTemaError("Tema kegiatan belum diisi");
      hasError = true;
    }
    if (selectedIds.length === 0) {
      setPesertaError("Pilih minimal satu anak peserta kegiatan");
      hasError = true;
    }
    if (hasError) return;

    const waktuLabel = `${waktuMulai.replace(":", ".")}–${waktuSelesai.replace(
      ":",
      "."
    )}`;
    const newItem: KegiatanItem = {
      id: `keg-${Date.now()}`,
      judul: judul.trim(),
      tema: tema.trim(),
      tanggal: tanggal.trim() || getWibIsoDate(),
      waktu: waktuLabel,
      aspek: "Seni & Motorik Halus",
      tujuan: `Kegiatan ${judul.trim()} pada tema ${tema.trim()} (${waktuLabel}).`,
      status: "Berlangsung",
      isToday: tanggal === getWibIsoDate(),
      pesertaIds: selectedIds,
    };

    await syncKegiatanToSupabase(newItem);
    const existing = loadKegiatanList();
    saveKegiatanList([newItem, ...existing]);

    router.push("/kegiatan?tersimpan=1");
  };

  const visibleAnak = showAllAnak ? anakList : anakList.slice(0, 3);
  const remainingCount = Math.max(0, anakList.length - visibleAnak.length);

  return (
    <MobileShell>
      {/* Header */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[8px]">
        <Link
          href="/kegiatan"
          aria-label="Kembali"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 hover:bg-[#F7F8FA]"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
        </Link>
        <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
          Tambah Kegiatan
        </h1>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[20px] flex flex-col gap-[12px]">
          <Input
            label="Judul kegiatan"
            placeholder="Contoh: Lukis Jari Warna Primer"
            value={judul}
            onChange={(e) => {
              setJudul(e.target.value);
              if (judulError) setJudulError("");
            }}
            error={judulError}
          />

          <Input
            label="Tema"
            placeholder="Contoh: Warna di Sekitarku"
            value={tema}
            onChange={(e) => {
              setTema(e.target.value);
              if (temaError) setTemaError("");
            }}
            error={temaError}
          />

          <Input
            label="Tanggal kegiatan"
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-[12px]">
            <Input
              label="Jam mulai"
              type="time"
              value={waktuMulai}
              onChange={(e) => setWaktuMulai(e.target.value)}
            />
            <Input
              label="Jam selesai"
              type="time"
              value={waktuSelesai}
              onChange={(e) => setWaktuSelesai(e.target.value)}
            />
          </div>

          {/* Peserta Kegiatan */}
          <div className="flex items-center justify-between pt-[4px]">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
              Peserta kegiatan
            </h2>
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-[14px] font-semibold leading-[20px] text-[#4E61F6] hover:underline cursor-pointer"
            >
              {allSelected ? "Batal semua" : "Pilih semua"}
            </button>
          </div>

          <p className="text-[14px] leading-[20px] text-[#646464]">
            {anakList.length === 0
              ? "Belum ada data anak. Minta Operator menambahkan anak di CMS terlebih dahulu."
              : `${selectedIds.length} dari ${anakList.length} anak dipilih`}
          </p>

          {pesertaError ? (
            <p role="alert" className="text-[14px] leading-[20px] text-[#EE443F]">
              {pesertaError}
            </p>
          ) : null}

          <div className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[14px]">
            {visibleAnak.map((anak) => {
              const checked = selectedIds.includes(anak.id);
              return (
                <button
                  key={anak.id}
                  type="button"
                  onClick={() => toggleAnak(anak.id)}
                  className="flex items-center gap-[12px] w-full text-left cursor-pointer"
                >
                  <span
                    className={`size-[24px] rounded-[8px] flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? "bg-[#4E61F6] text-white"
                        : "border-[1.5px] border-[#E5E7EA] bg-white"
                    }`}
                  >
                    {checked ? <Check className="size-[16px] stroke-[2.5]" /> : null}
                  </span>
                  <span className="text-[16px] leading-[24px] text-[#0E0E0E]">
                    {anak.nama}
                  </span>
                </button>
              );
            })}

            {remainingCount > 0 ? (
              <button
                type="button"
                onClick={() => setShowAllAnak(true)}
                className="text-left text-[14px] font-medium leading-[20px] text-[#646464] hover:text-[#4E61F6] cursor-pointer"
              >
                + {remainingCount} anak lainnya
              </button>
            ) : null}
          </div>
        </div>

        {/* Sticky White Footer */}
        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
          <Button type="submit">Simpan Kegiatan</Button>
        </footer>
      </form>
    </MobileShell>
  );
}
