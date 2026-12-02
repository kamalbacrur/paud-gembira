"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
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
  updateKegiatanInSupabase,
} from "@/lib/supabase/syncService";
import { getWibIsoDate } from "@/lib/utils/wibDate";

function parseWaktuRange(waktuRaw?: string): [string, string] {
  if (!waktuRaw) return ["08:00", "09:00"];
  const parts = waktuRaw.split(/[–-]/);
  const start = (parts[0] ?? "08:00").trim().replace(".", ":").slice(0, 5);
  const end = (parts[1] ?? "09:00").trim().replace(".", ":").slice(0, 5);
  return [
    /^\d{2}:\d{2}$/.test(start) ? start : "08:00",
    /^\d{2}:\d{2}$/.test(end) ? end : "09:00",
  ];
}

function TambahKegiatanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);

  const existingTarget = editId
    ? loadKegiatanList().find((k) => k.id === editId) ?? null
    : null;
  const [initStart, initEnd] = parseWaktuRange(existingTarget?.waktu);

  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [judul, setJudul] = useState(existingTarget?.judul ?? "");
  const [tema, setTema] = useState(existingTarget?.tema ?? "");
  const [tanggal, setTanggal] = useState(
    existingTarget?.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(existingTarget.tanggal)
      ? existingTarget.tanggal
      : "2026-01-01"
  );
  const [waktuMulai, setWaktuMulai] = useState(initStart);
  const [waktuSelesai, setWaktuSelesai] = useState(initEnd);
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    existingTarget ? existingTarget.pesertaIds : loadAnakList().map((a) => a.id)
  );
  const [showAllAnak, setShowAllAnak] = useState(false);

  const [judulError, setJudulError] = useState("");
  const [temaError, setTemaError] = useState("");
  const [pesertaError, setPesertaError] = useState("");
  const [submitAlert, setSubmitAlert] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!editId) {
        setTanggal(getWibIsoDate(new Date()));
      }
    }, 0);

    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const fresh = loadAnakList();
          setAnakList(fresh);
          if (editId) {
            const freshTarget = loadKegiatanList().find((k) => k.id === editId);
            if (freshTarget) {
              const [s, e] = parseWaktuRange(freshTarget.waktu);
              setJudul(freshTarget.judul);
              setTema(freshTarget.tema);
              if (/^\d{4}-\d{2}-\d{2}$/.test(freshTarget.tanggal)) {
                setTanggal(freshTarget.tanggal);
              }
              setWaktuMulai(s);
              setWaktuSelesai(e);
              setSelectedIds(freshTarget.pesertaIds);
            }
          } else {
            setSelectedIds((prev) =>
              prev.length === 0 ? fresh.map((a) => a.id) : prev
            );
          }
        }
      })
      .catch(() => {});

    return () => window.clearTimeout(t);
  }, [editId]);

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
    if (isSubmitting) return;

    setJudulError("");
    setTemaError("");
    setPesertaError("");
    setSubmitAlert(null);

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
    if (hasError) {
      if (!judul.trim() || !tema.trim()) {
        scrollAreaRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const waktuLabel = `${waktuMulai.replace(":", ".")}–${waktuSelesai.replace(
        ":",
        "."
      )}`;

      if (editId) {
        const updatedItem: KegiatanItem = {
          id: editId,
          judul: judul.trim(),
          tema: tema.trim(),
          tanggal: tanggal.trim() || getWibIsoDate(),
          waktu: waktuLabel,
          aspek: existingTarget?.aspek ?? "Seni & Motorik Halus",
          tujuan: `Kegiatan ${judul.trim()} pada tema ${tema.trim()} (${waktuLabel}).`,
          status: existingTarget?.status ?? "Berlangsung",
          isToday: tanggal === getWibIsoDate(),
          pesertaIds: selectedIds,
        };
        await updateKegiatanInSupabase(editId, updatedItem);
        const nextList = loadKegiatanList().map((k) =>
          k.id === editId ? updatedItem : k
        );
        saveKegiatanList(nextList);
        router.push(`/kegiatan/${editId}`);
        return;
      }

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

      const res = await syncKegiatanToSupabase(newItem);
      const savedItem: KegiatanItem = {
        ...newItem,
        id: res.id ?? newItem.id,
      };
      const existing = loadKegiatanList();
      saveKegiatanList([savedItem, ...existing]);

      router.push("/kegiatan?tersimpan=1");
    } catch (err) {
      setSubmitAlert(
        err instanceof Error && err.message
          ? err.message
          : "Terjadi kendala saat menyimpan kegiatan. Silakan coba ketuk Simpan Kegiatan kembali."
      );
      scrollAreaRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const visibleAnak = showAllAnak ? anakList : anakList.slice(0, 3);
  const remainingCount = Math.max(0, anakList.length - visibleAnak.length);

  return (
    <MobileShell>
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[8px]">
        <Link
          href={editId ? `/kegiatan/${editId}` : "/kegiatan"}
          aria-label="Kembali"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 hover:bg-[#F7F8FA]"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
        </Link>
        <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
          {editId ? "Ubah Kegiatan" : "Tambah Kegiatan"}
        </h1>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
        <div
          ref={scrollAreaRef}
          className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[20px] flex flex-col gap-[12px]"
        >
          {submitAlert ? (
            <Alert title="Gagal menyimpan kegiatan" description={submitAlert} />
          ) : null}

          <Input
            label="Judul kegiatan"
            placeholder="Contoh: Lukis Jari Warna Primer"
            disabled={isSubmitting}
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
            disabled={isSubmitting}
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
            disabled={isSubmitting}
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-[12px]">
            <Input
              label="Jam mulai"
              type="time"
              disabled={isSubmitting}
              value={waktuMulai}
              onChange={(e) => setWaktuMulai(e.target.value)}
            />
            <Input
              label="Jam selesai"
              type="time"
              disabled={isSubmitting}
              value={waktuSelesai}
              onChange={(e) => setWaktuSelesai(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between pt-[4px]">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
              Peserta kegiatan
            </h2>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={toggleSelectAll}
              className="text-[14px] font-semibold leading-[20px] text-[#4E61F6] hover:underline cursor-pointer disabled:opacity-50"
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
                  disabled={isSubmitting}
                  onClick={() => toggleAnak(anak.id)}
                  className="flex items-center gap-[12px] w-full text-left cursor-pointer disabled:opacity-60"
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
            {isSubmitting
              ? "Menyimpan Kegiatan..."
              : editId
                ? "Simpan Perubahan"
                : "Simpan Kegiatan"}
          </Button>
        </footer>
      </form>
    </MobileShell>
  );
}

export default function TambahKegiatanPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat formulir kegiatan...
          </div>
        </MobileShell>
      }
    >
      <TambahKegiatanContent />
    </Suspense>
  );
}
