"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Info, Loader2, Search, Sparkles, X } from "lucide-react";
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
import type {
  SifatKejadianAnekdot,
  TemplatAnekdotItem,
} from "@/lib/data/cmsStore";
import {
  DEFAULT_TEMPLAT_ANEKDOT,
  inferAspekFromUraian,
  loadTemplatAnekdotCache,
  renderTemplatAnekdotText,
} from "@/lib/data/defaultTemplatAnekdot";
import {
  fetchTemplatAnekdotFromSupabase,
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

  // Inisialisasi konsisten antara SSR & Client agar bebas hydration warning ("1 Issue")
  const [anakList, setAnakList] = useState<AnakItem[]>([]);
  const [selectedAnakId, setSelectedAnakId] = useState<number>(0);
  const [showAnakPicker, setShowAnakPicker] = useState(false);
  const [tanggal, setTanggal] = useState("2026-01-01");
  const [waktu, setWaktu] = useState("08:00");
  const [tempat, setTempat] = useState("Sentra balok");
  const [uraian, setUraian] = useState("");
  const [tindakLanjut, setTindakLanjut] = useState("");
  const [uraianError, setUraianError] = useState("");
  const [submitAlert, setSubmitAlert] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);

  // Quick-Pick Templat Anekdot (Auto-Fill Uraian, Aspek, & Tindak Lanjut)
  const [templatList, setTemplatList] = useState<TemplatAnekdotItem[]>(() =>
    DEFAULT_TEMPLAT_ANEKDOT.filter((t) => t.statusAktif)
  );
  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplatAnekdotItem | null>(null);
  const [uraianEditedManually, setUraianEditedManually] = useState(false);
  const [quickAspekFilter, setQuickAspekFilter] = useState<string>("Semua");
  const [quickSifatFilter, setQuickSifatFilter] = useState<
    "Semua" | SifatKejadianAnekdot
  >("Semua");
  const [quickSearch, setQuickSearch] = useState("");
  const [showAllQuickChips, setShowAllQuickChips] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const now = new Date();
      setTanggal(getWibIsoDate(now));
      setWaktu(getWibHtmlTime(now));

      const cachedAnak = loadAnakList();
      if (cachedAnak.length > 0) {
        setAnakList(cachedAnak);
        setSelectedAnakId((prev) => prev || (cachedAnak[0]?.id ?? 0));
      }

      const cachedTpl = loadTemplatAnekdotCache().filter((x) => x.statusAktif);
      if (cachedTpl.length > 0) {
        setTemplatList(cachedTpl);
      }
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

    fetchTemplatAnekdotFromSupabase({ onlyActive: true })
      .then((res) => {
        if (res.rows.length > 0) {
          setTemplatList(res.rows);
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

  const resolveMatchingAspek = (aspekName: string): string => {
    const norm = aspekName.toLowerCase().replace(/[^a-z]/g, "");
    const matched = ASPEK_LIST.find(
      (a) => a.toLowerCase().replace(/[^a-z]/g, "") === norm
    );
    return matched ?? aspekName;
  };

  const handleSelectQuickTemplate = (tpl: TemplatAnekdotItem) => {
    const anakName = selectedAnak.id !== 0 ? selectedAnak.nama : "Anak";
    setSelectedTemplate(tpl);
    setUraianEditedManually(false);
    setUraian(renderTemplatAnekdotText(tpl.templatUraian, anakName));
    setTindakLanjut(tpl.templatTindakLanjut);
    if (uraianError) setUraianError("");
  };

  const handleClearQuickTemplate = () => {
    setSelectedTemplate(null);
    setUraianEditedManually(false);
    setUraian("");
    setTindakLanjut("");
  };

  const handleSelectAnak = (anak: AnakItem) => {
    setSelectedAnakId(anak.id);
    setShowAnakPicker(false);
    if (selectedTemplate && !uraianEditedManually) {
      setUraian(
        renderTemplatAnekdotText(selectedTemplate.templatUraian, anak.nama)
      );
    }
  };

  const filteredQuickTemplates = templatList.filter((tpl) => {
    if (quickAspekFilter !== "Semua" && tpl.aspek !== quickAspekFilter) {
      return false;
    }
    if (
      quickSifatFilter !== "Semua" &&
      tpl.sifatKejadian !== quickSifatFilter
    ) {
      return false;
    }
    if (quickSearch.trim()) {
      const q = quickSearch.trim().toLowerCase();
      return (
        tpl.labelSingkat.toLowerCase().includes(q) ||
        tpl.templatUraian.toLowerCase().includes(q) ||
        tpl.aspek.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const isQuickFiltered =
    quickAspekFilter !== "Semua" ||
    quickSifatFilter !== "Semua" ||
    quickSearch.trim().length > 0;
  const visibleQuickTemplates =
    showAllQuickChips || isQuickFiltered
      ? filteredQuickTemplates
      : filteredQuickTemplates.slice(0, 8);

  // Aspek otomatis: mengikuti templat yang dipilih, atau filter aspek aktif, atau kata kunci uraian manual
  const resolvedAutoAspek = selectedTemplate
    ? resolveMatchingAspek(selectedTemplate.aspek)
    : quickAspekFilter !== "Semua"
      ? resolveMatchingAspek(quickAspekFilter)
      : inferAspekFromUraian(uraian);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setUraianError("");
    setSubmitAlert(null);

    if (!uraian.trim()) {
      setUraianError(
        "Uraian kejadian belum diisi. Pilih kejadian cepat di atas atau tulis singkat apa yang terjadi."
      );
      return;
    }

    if (selectedAnak.id === 0) {
      setUraianError(
        "Belum ada data anak. Tambahkan data anak di CMS Operator terlebih dahulu."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const isOnline =
        typeof navigator === "undefined" ? true : navigator.onLine;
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
          tindakLanjut.trim() ||
          "Amati perkembangan perilaku ini pada kegiatan berikutnya.",
        aspekTags: [resolvedAutoAspek],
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

          {/* Quick-Pick Kategori Kejadian (Aspek sudah melekat otomatis di tiap templat) */}
          <section className="rounded-[14px] bg-white border border-[#E6E8EE] p-[14px] flex flex-col gap-[10px]">
            <div className="flex items-center justify-between gap-[8px]">
              <div className="flex items-center gap-[6px]">
                <Sparkles className="size-[16px] text-[#4E61F6] shrink-0" />
                <span className="text-[14px] font-semibold text-[#1E2235]">
                  Pilih Kejadian Cepat
                </span>
              </div>
              {selectedTemplate ? (
                <button
                  type="button"
                  onClick={handleClearQuickTemplate}
                  className="text-[12px] font-semibold text-[#EE443F] hover:underline cursor-pointer"
                >
                  Kosongkan
                </button>
              ) : (
                <span className="text-[11px] font-medium text-[#6B7085]">
                  Isi otomatis &amp; bisa diedit
                </span>
              )}
            </div>

            {/* Cari cepat templat */}
            <div className="flex items-center gap-[8px] h-[36px] px-[10px] rounded-[10px] border border-[#E5E7EA] bg-[#F7F8FA] focus-within:bg-white focus-within:border-[#4E61F6]">
              <Search className="size-[15px] text-[#6B7085] shrink-0" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Cari kejadian (misal: berdoa, berbagi, menangis)..."
                className="flex-1 bg-transparent text-[13px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
              />
              {quickSearch ? (
                <button
                  type="button"
                  onClick={() => setQuickSearch("")}
                  aria-label="Hapus pencarian templat"
                  className="text-[#6B7085] cursor-pointer"
                >
                  <X className="size-[14px]" />
                </button>
              ) : null}
            </div>

            {/* Filter Sifat & Kategori Aspek Templat */}
            <div className="flex items-center gap-[6px] overflow-x-auto pb-[2px] no-scrollbar">
              {(
                [
                  { id: "Semua", label: "Semua" },
                  { id: "positif", label: "Positif" },
                  { id: "pendampingan", label: "Pendampingan" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setQuickSifatFilter(s.id)}
                  className={`shrink-0 h-[28px] px-[10px] rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    quickSifatFilter === s.id
                      ? "bg-[#1E2235] text-white"
                      : "bg-[#F2F4F8] text-[#646464]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
              <span className="text-[#D8DCE8] shrink-0">|</span>
              <button
                type="button"
                onClick={() => setQuickAspekFilter("Semua")}
                className={`shrink-0 h-[28px] px-[10px] rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  quickAspekFilter === "Semua"
                    ? "bg-[#EEF0FE] text-[#4E61F6] border border-[#4E61F6]/40"
                    : "bg-white border border-[#E6E8EE] text-[#646464]"
                }`}
              >
                Semua Aspek
              </button>
              {ASPEK_LIST.map((aspek) => (
                <button
                  key={aspek}
                  type="button"
                  onClick={() => setQuickAspekFilter(aspek)}
                  className={`shrink-0 h-[28px] px-[10px] rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    quickAspekFilter === aspek
                      ? "bg-[#EEF0FE] text-[#4E61F6] border border-[#4E61F6]/40"
                      : "bg-white border border-[#E6E8EE] text-[#646464]"
                  }`}
                >
                  {aspek}
                </button>
              ))}
            </div>

            {/* Daftar Chip Kejadian */}
            {visibleQuickTemplates.length === 0 ? (
              <p className="text-[12.5px] text-[#6B7085] py-[6px]">
                Kejadian tidak ditemukan. Anda tetap dapat mengetik uraian manual di
                bawah.
              </p>
            ) : (
              <div className="flex flex-wrap gap-[7px]">
                {visibleQuickTemplates.map((tpl) => {
                  const isSelected = selectedTemplate?.id === tpl.id;
                  const isPositif = tpl.sifatKejadian === "positif";
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectQuickTemplate(tpl)}
                      className={`min-h-[34px] px-[11px] py-[6px] rounded-[10px] text-[12.5px] font-medium text-left transition-colors cursor-pointer border ${
                        isSelected
                          ? "bg-[#4E61F6] text-white border-[#4E61F6]"
                          : isPositif
                            ? "bg-[#E7F6EE]/60 text-[#1F6E35] border-[#43B75D]/35 hover:border-[#2B8A44]"
                            : "bg-[#FFF7E6]/80 text-[#9E6300] border-[#FFAA00]/40 hover:border-[#CC8800]"
                      }`}
                    >
                      {tpl.labelSingkat}
                    </button>
                  );
                })}
              </div>
            )}

            {!isQuickFiltered && filteredQuickTemplates.length > 8 ? (
              <button
                type="button"
                onClick={() => setShowAllQuickChips((prev) => !prev)}
                className="text-[12.5px] font-semibold text-[#4E61F6] hover:underline self-start cursor-pointer"
              >
                {showAllQuickChips
                  ? "Tampilkan lebih ringkas"
                  : `Lihat semua kejadian (${filteredQuickTemplates.length})`}
              </button>
            ) : null}
          </section>

          {/* Uraian kejadian dengan penghitung 500 karakter */}
          <div className="flex flex-col gap-[8px]">
            <div className="flex items-center justify-between gap-[8px] flex-wrap">
              <label
                htmlFor="uraian-kejadian"
                className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E]"
              >
                Uraian kejadian
              </label>
              {selectedTemplate ? (
                <span className="text-[11px] font-semibold text-[#4E61F6] bg-[#EEF0FE] px-[8px] py-[2px] rounded-full">
                  {resolvedAutoAspek} · Bisa diedit
                </span>
              ) : uraian.trim().length > 0 ? (
                <span className="text-[11px] font-medium text-[#6B7085] bg-[#F2F4F8] px-[8px] py-[2px] rounded-full">
                  Aspek otomatis: {resolvedAutoAspek}
                </span>
              ) : null}
            </div>
            <div
              className={`rounded-[12px] border-[1.5px] bg-white p-[14px] flex flex-col gap-[8px] ${
                uraianError
                  ? "border-[#EE443F]"
                  : "border-[#E5E7EA] focus-within:border-[#4E61F6]"
              }`}
            >
              <textarea
                id="uraian-kejadian"
                rows={4}
                maxLength={500}
                value={uraian}
                onChange={(e) => {
                  setUraian(e.target.value);
                  setUraianEditedManually(true);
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

          {/* Panduan penulisan anekdot */}
          <div className="rounded-[12px] bg-[#EEF0FE] p-[14px] flex items-start gap-[10px]">
            <Info className="size-[18px] text-[#4E61F6] shrink-0 mt-[2px]" />
            <p className="text-[13px] leading-[18px] text-[#1E2235]">
              Tulis yang terlihat, bukan tafsiran. Misalnya &ldquo;Bima menangis setelah
              baloknya disenggol&rdquo;, bukan &ldquo;Bima cengeng&rdquo;.
            </p>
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
                  onClick={() => handleSelectAnak(anak)}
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
