"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BarChart3, CheckCircle2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import { Alert } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
        {/* Search Input berbasis shadcn/ui */}
        {searchOpen ? (
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama anak atau isi catatan..."
            leftIcon={<Search className="size-4.5 text-[#9EA2AE]" />}
          />
        ) : null}

        {/* Toast Sukses 3.2 */}
        {toastMessage ? (
          <Alert variant="success" className="py-3 px-3.5">
            <CheckCircle2 className="size-5" />
            <div className="flex items-center justify-between gap-2 col-start-2">
              <p className="text-[14px] font-semibold text-[#131927]">{toastMessage}</p>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                aria-label="Tutup notifikasi"
                className="text-[#646464] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          </Alert>
        ) : null}

        {/* Tab Bar berbasis Tabs shadcn/ui */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as CatatanTab)}
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="observasi">Observasi</TabsTrigger>
            <TabsTrigger value="anekdot">Anekdot</TabsTrigger>
            <TabsTrigger value="karya">Hasil Karya</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* TAB 1: ANEKDOT (3.0 & 3.2) */}
        {activeTab === "anekdot" ? (
          <div className="flex flex-col gap-3.5">
            {filteredAnekdot.length === 0 ? (
              <Card className="rounded-[16px] px-5 py-8 text-center items-center gap-2">
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada catatan anekdot
                </p>
                <p className="text-[14px] text-muted-foreground">
                  Catat momen penting perilaku atau ucapan anak hari ini.
                </p>
              </Card>
            ) : (
              filteredAnekdot.map((item) => {
                const anak = getAnak(item.anakId);
                return (
                  <Card
                    key={item.id}
                    className="p-0 gap-0 rounded-[16px] hover:border-primary/50 transition-colors"
                  >
                    <Link
                      href={`/catatan/anekdot/${item.id}`}
                      className="p-4 flex flex-col gap-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8 shrink-0">
                          <AvatarFallback className="bg-primary text-primary-foreground text-[12px] font-semibold">
                            {anak.inisial}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-semibold leading-[20px] text-foreground truncate">
                            {anak.nama}
                          </p>
                          <p className="text-[12px] leading-[16px] text-muted-foreground">
                            {item.waktuLabel}
                          </p>
                        </div>
                      </div>
                      <p className="text-[14px] leading-[20px] text-[#1E2235] line-clamp-3">
                        {item.uraianKejadian}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {item.aspekTags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="rounded-[8px]">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </Link>
                  </Card>
                );
              })
            )}
          </div>
        ) : null}

        {/* TAB 2: HASIL KARYA (3.12 Galeri Hasil Karya) */}
        {activeTab === "karya" ? (
          <div className="flex flex-col gap-3.5">
            {filteredKarya.length === 0 ? (
              <Card className="rounded-[16px] px-5 py-8 text-center items-center gap-2">
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada hasil karya
                </p>
                <p className="text-[14px] text-muted-foreground">
                  Unggah foto lukisan, kolase, atau karya anak lainnya.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filteredKarya.map((karya) => {
                  const anak = getAnak(karya.anakId);
                  return (
                    <Link
                      key={karya.id}
                      href={`/catatan/karya/${karya.id}`}
                      className="flex flex-col gap-1.5 group"
                    >
                      <div className="h-[130px] w-full rounded-[14px] bg-secondary border border-border overflow-hidden flex items-center justify-center group-hover:border-primary/60 transition-colors">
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
                      <p className="text-[12px] leading-[16px] text-muted-foreground truncate">
                        {anak.nama.split(" ")[0]} · {karya.tanggalLabel.replace(" 2026", "")}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* TAB 3: OBSERVASI */}
        {activeTab === "observasi" ? (
          <div className="flex flex-col gap-3">
            {filteredObservasi.length === 0 ? (
              <Card className="rounded-[16px] px-5 py-8 text-center items-center gap-2">
                <p className="text-[15px] font-semibold text-[#1E2235]">
                  Belum ada catatan observasi
                </p>
                <p className="text-[14px] text-muted-foreground">
                  Catat capaian perkembangan anak pada kegiatan hari ini.
                </p>
              </Card>
            ) : (
              filteredObservasi.map((obs) => {
                const anak = getAnak(obs.anakId);
                const ind = indikatorList.find((i) => i.id === obs.indikatorId);
                return (
                  <Card key={obs.id} className="rounded-[16px] p-4 gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8 shrink-0">
                          <AvatarFallback className="bg-primary text-primary-foreground text-[12px] font-semibold">
                            {anak.inisial}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-[14px] font-semibold text-foreground">
                            {anak.nama}
                          </p>
                          <p className="text-[12px] text-muted-foreground">
                            Hari ini · {obs.createdAt}
                          </p>
                        </div>
                      </div>
                      <Badge variant="success" className="rounded-[8px]">
                        {obs.capaian}
                      </Badge>
                    </div>
                    <p className="text-[13px] font-medium text-primary">
                      {ind?.label ?? "Indikator perkembangan"}
                    </p>
                    {obs.catatan ? (
                      <p className="text-[14px] leading-[20px] text-[#1E2235]">
                        {obs.catatan}
                      </p>
                    ) : null}
                  </Card>
                );
              })
            )}
          </div>
        ) : null}
      </div>

      {/* Fixed Action Bar di atas BottomNav agar guru tidak perlu scroll ke bawah */}
      <div className="shrink-0 bg-card border-t border-border px-5 py-2.5 shadow-[0_-4px_14px_rgba(14,16,32,0.03)]">
        {activeTab === "anekdot" ? (
          <Button asChild fullWidth size="default">
            <Link href="/catatan/anekdot/tambah">
              <Plus className="size-4" />
              <span>Tulis Catatan Anekdot</span>
            </Link>
          </Button>
        ) : activeTab === "karya" ? (
          <Button asChild fullWidth size="default">
            <Link href="/catatan/karya/unggah">
              <Plus className="size-4" />
              <span>Unggah Hasil Karya</span>
            </Link>
          </Button>
        ) : (
          <Button asChild fullWidth size="default">
            <Link href="/observasi/catat">
              <Plus className="size-4" />
              <span>Catat Observasi Baru</span>
            </Link>
          </Button>
        )}
      </div>

      <BottomNav />

      {/* Filter Anak Bottom Sheet berbasis Sheet shadcn/ui */}
      <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent side="bottom" className="max-h-[70dvh] px-5 pt-3 pb-6 gap-3">
          <div className="flex justify-center">
            <div className="h-1 w-10 rounded-full bg-border" />
          </div>
          <SheetHeader className="text-left">
            <SheetTitle className="text-[16px]">Filter berdasarkan anak</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedAnakFilter("all");
                setFilterOpen(false);
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-[10px] text-[14px] font-medium cursor-pointer ${
                selectedAnakFilter === "all"
                  ? "bg-secondary text-primary font-semibold"
                  : "text-[#1E2235] hover:bg-background"
              }`}
            >
              Semua anak di kelas
            </button>
            {loadAnakList().map((anak) => (
              <button
                key={anak.id}
                type="button"
                onClick={() => {
                  setSelectedAnakFilter(anak.id);
                  setFilterOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-[10px] text-[14px] font-medium cursor-pointer ${
                  selectedAnakFilter === anak.id
                    ? "bg-secondary text-primary font-semibold"
                    : "text-[#1E2235] hover:bg-background"
                }`}
              >
                {anak.nama}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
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
