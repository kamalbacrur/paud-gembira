"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BarChart3, SlidersHorizontal, X } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import { Button } from "@/components/ui/Button";
import {
  findAnakById,
  loadAnakList,
  loadAnekdotList,
  loadIndikatorList,
  loadKaryaList,
  loadObservasiList,
  type AnekdotItem,
  type HasilKaryaItem,
  type IndikatorItem,
  type ObservasiItem,
} from "@/lib/data/guruStore";
import { hydrateGuruDataFromSupabase } from "@/lib/supabase/syncService";

type CatatanTab = "observasi" | "anekdot" | "karya";

function CatatanContent() {
  const searchParams = useSearchParams();

  const initialTab = (): CatatanTab => {
    const t = searchParams.get("tab");
    if (t === "observasi" || t === "karya" || t === "anekdot") return t;
    return "anekdot";
  };

  const [activeTab, setActiveTab] = useState<CatatanTab>(initialTab);
  const [anekdotList, setAnekdotList] = useState<AnekdotItem[]>(() =>
    loadAnekdotList()
  );
  const [karyaList, setKaryaList] = useState<HasilKaryaItem[]>(() =>
    loadKaryaList()
  );
  const [observasiList, setObservasiList] = useState<ObservasiItem[]>(() =>
    loadObservasiList()
  );
  const [indikatorList, setIndikatorList] = useState<IndikatorItem[]>(() =>
    loadIndikatorList()
  );

  useEffect(() => {
    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          setAnekdotList(loadAnekdotList());
          setKaryaList(loadKaryaList());
          setObservasiList(loadObservasiList());
          setIndikatorList(loadIndikatorList());
        }
      })
      .catch(() => {});
  }, []);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAnakFilter, setSelectedAnakFilter] = useState<number | "all">("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(() => {
    const saved = searchParams.get("tersimpan");
    if (saved === "anekdot") return "Catatan anekdot berhasil disimpan.";
    if (saved === "karya") return "Hasil karya berhasil diunggah.";
    return null;
  });

  const getAnak = (id: number) =>
    findAnakById(id);

  const q = searchQuery.trim().toLowerCase();

  const filteredAnekdot = anekdotList.filter((item) => {
    if (selectedAnakFilter !== "all" && item.anakId !== selectedAnakFilter) {
      return false;
    }
    if (!q) return true;
    const anak = getAnak(item.anakId);
    return (
      anak.nama.toLowerCase().includes(q) ||
      item.uraianKejadian.toLowerCase().includes(q) ||
      item.aspekTags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const filteredKarya = karyaList.filter((item) => {
    if (selectedAnakFilter !== "all" && item.anakId !== selectedAnakFilter) {
      return false;
    }
    if (!q) return true;
    const anak = getAnak(item.anakId);
    return (
      anak.nama.toLowerCase().includes(q) ||
      item.judulKarya.toLowerCase().includes(q) ||
      item.keterangan.toLowerCase().includes(q)
    );
  });

  const filteredObservasi = observasiList.filter((item) => {
    if (selectedAnakFilter !== "all" && item.anakId !== selectedAnakFilter) {
      return false;
    }
    if (!q) return true;
    const anak = getAnak(item.anakId);
    const ind = indikatorList.find((i) => i.id === item.indikatorId);
    return (
      anak.nama.toLowerCase().includes(q) ||
      (ind?.label.toLowerCase().includes(q) ?? false) ||
      item.catatan.toLowerCase().includes(q)
    );
  });

  return (
    <MobileShell>
      {/* Header 3.0 */}
      <header className="flex items-center gap-[10px] px-[20px] pt-[16px] pb-[12px]">
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Catatan
        </h1>
        <Link
          href="/catatan/rekapitulasi"
          aria-label="Lihat rekapitulasi perkembangan"
          className="h-[34px] px-[10px] rounded-full bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center gap-[6px] hover:bg-[#E1E5FD]"
        >
          <BarChart3 className="size-[15px]" />
          <span>Rekap</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((prev) => !prev);
            if (searchOpen) setSearchQuery("");
          }}
          aria-label="Cari catatan"
          className="size-[34px] rounded-full flex items-center justify-center hover:bg-white cursor-pointer"
        >
          {searchOpen ? (
            <X className="size-[20px] text-[#1E2235]" />
          ) : (
            <img src="/icons/search.svg" alt="" width={20} height={20} />
          )}
        </button>
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          aria-label="Filter catatan"
          className={`size-[34px] rounded-full flex items-center justify-center cursor-pointer ${
            selectedAnakFilter !== "all"
              ? "bg-[#EEF0FE] text-[#4E61F6]"
              : "text-[#1E2235] hover:bg-white"
          }`}
        >
          <SlidersHorizontal className="size-[18px]" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[24px] flex flex-col gap-[16px]">
        {/* Search Input */}
        {searchOpen ? (
          <div className="flex items-center gap-[10px] rounded-[12px] border-[1.5px] border-[#E5E7EA] bg-white px-[12px] py-[10px]">
            <img src="/icons/search.svg" alt="" width={18} height={18} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama anak atau isi catatan..."
              className="flex-1 text-[15px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
            />
          </div>
        ) : null}

        {/* Toast Sukses 3.2 */}
        {toastMessage ? (
          <div
            role="status"
            className="flex items-center justify-between gap-[12px] rounded-[12px] border-[1.5px] border-[#43B75D] bg-[#E7F6EE] px-[14px] py-[12px]"
          >
            <div className="flex items-center gap-[10px]">
              <img src="/icons/check-circle.svg" alt="" width={20} height={20} />
              <p className="text-[14px] font-semibold text-[#131927]">{toastMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Tutup notifikasi"
              className="text-[#646464] cursor-pointer"
            >
              <X className="size-[16px]" />
            </button>
          </div>
        ) : null}

        {/* Tab Bar (Observasi | Anekdot | Hasil Karya) */}
        <div className="grid grid-cols-3 gap-[6px] p-[4px] rounded-[12px] bg-[#ECEEF4]">
          {(
            [
              { id: "observasi", label: "Observasi" },
              { id: "anekdot", label: "Anekdot" },
              { id: "karya", label: "Hasil Karya" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-[36px] rounded-[9px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-white text-[#4E61F6] shadow-[0_1px_3px_rgba(14,16,32,0.08)]"
                    : "text-[#6B7085] hover:text-[#1E2235]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ANEKDOT (3.0 & 3.2) */}
        {activeTab === "anekdot" ? (
          <div className="flex flex-col gap-[14px]">
            {filteredAnekdot.length === 0 ? (
              <div className="bg-white border border-[#E6E8EE] rounded-[16px] px-[20px] py-[32px] text-center flex flex-col items-center gap-[8px]">
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada catatan anekdot
                </p>
                <p className="text-[14px] text-[#6B7085]">
                  Catat momen penting perilaku atau ucapan anak hari ini.
                </p>
              </div>
            ) : (
              filteredAnekdot.map((item) => {
                const anak = getAnak(item.anakId);
                return (
                  <Link
                    key={item.id}
                    href={`/catatan/anekdot/${item.id}`}
                    className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[10px] hover:border-[#4E61F6]/50 transition-colors"
                  >
                    <div className="flex items-center gap-[12px]">
                      <div className="size-[32px] rounded-full bg-[#4E61F6] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
                        {anak.inisial}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold leading-[20px] text-[#0E0E0E] truncate">
                          {anak.nama}
                        </p>
                        <p className="text-[12px] leading-[16px] text-[#6B7085]">
                          {item.waktuLabel}
                        </p>
                      </div>
                    </div>
                    <p className="text-[14px] leading-[20px] text-[#1E2235] line-clamp-3">
                      {item.uraianKejadian}
                    </p>
                    <div className="flex flex-wrap gap-[6px]">
                      {item.aspekTags.map((tag) => (
                        <span
                          key={tag}
                          className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[11px] font-semibold inline-flex items-center"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </Link>
                );
              })
            )}

            <Link href="/catatan/anekdot/tambah" className="block w-full pt-[4px]">
              <Button type="button">Tulis Catatan Anekdot</Button>
            </Link>
          </div>
        ) : null}

        {/* TAB 2: HASIL KARYA (3.12 Galeri Hasil Karya) */}
        {activeTab === "karya" ? (
          <div className="flex flex-col gap-[14px]">
            {filteredKarya.length === 0 ? (
              <div className="bg-white border border-[#E6E8EE] rounded-[16px] px-[20px] py-[32px] text-center flex flex-col items-center gap-[8px]">
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada hasil karya
                </p>
                <p className="text-[14px] text-[#6B7085]">
                  Unggah foto lukisan, kolase, atau karya anak lainnya.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-[12px]">
                {filteredKarya.map((karya) => {
                  const anak = getAnak(karya.anakId);
                  return (
                    <Link
                      key={karya.id}
                      href={`/catatan/karya/${karya.id}`}
                      className="flex flex-col gap-[6px] group"
                    >
                      <div className="h-[130px] w-full rounded-[14px] bg-[#EEF0FE] border border-[#E6E8EE] overflow-hidden flex items-center justify-center group-hover:border-[#4E61F6]/60 transition-colors">
                        {karya.previewUrl ? (
                          <img
                            src={karya.previewUrl}
                            alt={karya.judulKarya}
                            className="size-full object-cover"
                          />
                        ) : (
                          <img
                            src="/icons/media-image.svg"
                            alt=""
                            width={32}
                            height={32}
                          />
                        )}
                      </div>
                      <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235] truncate">
                        {karya.judulKarya}
                      </p>
                      <p className="text-[12px] leading-[16px] text-[#6B7085] truncate">
                        {anak.nama.split(" ")[0]} · {karya.tanggalLabel.replace(" 2026", "")}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}

            <Link href="/catatan/karya/unggah" className="block w-full pt-[4px]">
              <Button type="button">Unggah Hasil Karya</Button>
            </Link>
          </div>
        ) : null}

        {/* TAB 3: OBSERVASI */}
        {activeTab === "observasi" ? (
          <div className="flex flex-col gap-[12px]">
            {filteredObservasi.length === 0 ? (
              <div className="bg-white border border-[#E6E8EE] rounded-[16px] px-[20px] py-[32px] text-center flex flex-col items-center gap-[8px]">
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada catatan observasi
                </p>
                <p className="text-[14px] text-[#6B7085]">
                  Catat capaian perkembangan anak pada kegiatan hari ini.
                </p>
              </div>
            ) : (
              filteredObservasi.map((obs) => {
                const anak = getAnak(obs.anakId);
                const ind = indikatorList.find((i) => i.id === obs.indikatorId);
              return (
                <div
                  key={obs.id}
                  className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[8px]"
                >
                  <div className="flex items-center justify-between gap-[8px]">
                    <div className="flex items-center gap-[10px]">
                      <div className="size-[32px] rounded-full bg-[#4E61F6] text-white text-[13px] font-semibold flex items-center justify-center">
                        {anak.inisial}
                      </div>
                      <div>
                        <p className="text-[14px] font-semibold text-[#0E0E0E]">
                          {anak.nama}
                        </p>
                        <p className="text-[12px] text-[#6B7085]">
                          Hari ini · {obs.createdAt}
                        </p>
                      </div>
                    </div>
                    <span className="h-[24px] px-[10px] rounded-[8px] bg-[#E7F6EE] text-[#2B8A44] text-[12px] font-semibold inline-flex items-center">
                      {obs.capaian}
                    </span>
                  </div>
                  <p className="text-[13px] font-medium text-[#4E61F6]">
                    {ind?.label ?? "Indikator perkembangan"}
                  </p>
                  {obs.catatan ? (
                    <p className="text-[14px] leading-[20px] text-[#1E2235]">
                      {obs.catatan}
                    </p>
                  ) : null}
                </div>
              );
            })
            )}

            <Link href="/observasi/catat" className="block w-full pt-[4px]">
              <Button type="button">Catat Observasi Baru</Button>
            </Link>
          </div>
        ) : null}
      </div>

      <BottomNav />

      {/* Filter Anak Bottom Sheet */}
      {filterOpen ? (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end bg-[rgba(14,16,32,0.45)]"
          onClick={() => setFilterOpen(false)}
        >
          <div
            className="w-full max-h-[65%] rounded-t-[24px] bg-white px-[20px] pt-[12px] pb-[24px] flex flex-col gap-[12px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center">
              <div className="h-[4px] w-[40px] rounded-[2px] bg-[#E6E8EE]" />
            </div>
            <h3 className="text-[16px] font-semibold text-[#1E2235]">
              Filter berdasarkan anak
            </h3>
            <div className="overflow-y-auto flex flex-col gap-[6px]">
              <button
                type="button"
                onClick={() => {
                  setSelectedAnakFilter("all");
                  setFilterOpen(false);
                }}
                className={`w-full text-left px-[14px] py-[10px] rounded-[10px] text-[14px] font-medium cursor-pointer ${
                  selectedAnakFilter === "all"
                    ? "bg-[#EEF0FE] text-[#4E61F6] font-semibold"
                    : "text-[#1E2235] hover:bg-[#F7F8FA]"
                }`}
              >
                Semua anak Kelas A
              </button>
              {loadAnakList().map((anak) => (
                <button
                  key={anak.id}
                  type="button"
                  onClick={() => {
                    setSelectedAnakFilter(anak.id);
                    setFilterOpen(false);
                  }}
                  className={`w-full text-left px-[14px] py-[10px] rounded-[10px] text-[14px] font-medium cursor-pointer ${
                    selectedAnakFilter === anak.id
                      ? "bg-[#EEF0FE] text-[#4E61F6] font-semibold"
                      : "text-[#1E2235] hover:bg-[#F7F8FA]"
                  }`}
                >
                  {anak.nama}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </MobileShell>
  );
}

export default function CatatanPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat catatan...
          </div>
        </MobileShell>
      }
    >
      <CatatanContent />
    </Suspense>
  );
}
