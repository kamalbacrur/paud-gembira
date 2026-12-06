"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { MobileShell } from "@/components/ui/MobileShell";
import { KartuAnak } from "@/components/ui/KartuAnak";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  loadAnakList,
  loadKegiatanList,
  loadObservasiList,
  saveKegiatanList,
  type KegiatanItem,
  type ObservasiItem,
} from "@/lib/data/guruStore";
import {
  deleteKegiatanInSupabase,
  hydrateGuruDataFromSupabase,
} from "@/lib/supabase/syncService";

function DetailKegiatanContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [kegiatan, setKegiatan] = useState<KegiatanItem | null>(() => {
    const list = loadKegiatanList();
    return list.find((k) => k.id === params.id) ?? list[0] ?? null;
  });
  const [observasiList, setObservasiList] = useState<ObservasiItem[]>(() =>
    loadObservasiList()
  );

  useEffect(() => {
    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const list = loadKegiatanList();
          setKegiatan(list.find((k) => k.id === params.id) ?? list[0] ?? null);
          setObservasiList(loadObservasiList());
        }
      })
      .catch(() => {});
  }, [params.id]);
  const [showAllPeserta, setShowAllPeserta] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  if (!kegiatan) {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center gap-[12px] px-[20px]">
          <p className="text-[16px] font-semibold text-[#1E2235]">
            Kegiatan tidak ditemukan
          </p>
          <Link href="/kegiatan" className="text-[14px] font-semibold text-[#4E61F6]">
            Kembali ke Daftar Kegiatan
          </Link>
        </div>
      </MobileShell>
    );
  }

  const pesertaAnak = loadAnakList().filter((a) =>
    kegiatan.pesertaIds.includes(a.id)
  );
  const observedIds = new Set(
    observasiList
      .filter((o) => o.kegiatanId === kegiatan.id)
      .map((o) => o.anakId)
  );
  const observedCount = pesertaAnak.filter((a) => observedIds.has(a.id)).length;
  const progressPercent =
    pesertaAnak.length > 0
      ? Math.round((observedCount / pesertaAnak.length) * 100)
      : 0;

  const visiblePeserta = showAllPeserta ? pesertaAnak : pesertaAnak.slice(0, 3);

  const handleDelete = async () => {
    await deleteKegiatanInSupabase(kegiatan.id);
    const remaining = loadKegiatanList().filter((k) => k.id !== kegiatan.id);
    saveKegiatanList(remaining);
    router.push("/kegiatan");
  };

  return (
    <MobileShell>
      {/* Header */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <Link
          href="/kegiatan"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Detail Kegiatan
        </h1>
        <button
          type="button"
          onClick={() => setShowActionMenu(true)}
          aria-label="Menu aksi kegiatan"
          className="size-[32px] rounded-full flex items-center justify-center hover:bg-white cursor-pointer"
        >
          <img src="/icons/more-vert.svg" alt="" width={22} height={22} />
        </button>
      </header>

      {/* Konten */}
      <div className="flex-1 overflow-y-auto px-5 pt-1 pb-5 flex flex-col gap-4">
        {/* Info Kegiatan */}
        <Card className="rounded-[16px] p-4 gap-3">
          <div className="flex items-center gap-2">
            {kegiatan.isToday ? (
              <Badge className="h-7 px-3 rounded-[8px] bg-[#0095FF] text-white">
                Hari ini
              </Badge>
            ) : null}
            <Badge className="h-7 px-3 rounded-[8px] bg-[#43B75D] text-white">
              {kegiatan.status}
            </Badge>
          </div>

          <h2 className="text-[22px] font-bold leading-[30px] text-[#1E2235]">
            {kegiatan.judul}
          </h2>

          <div className="flex flex-col gap-2.5">
            {[
              { label: "Tema", value: kegiatan.tema },
              { label: "Tanggal", value: kegiatan.tanggal },
              { label: "Waktu", value: kegiatan.waktu },
              { label: "Aspek", value: kegiatan.aspek },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3">
                <span className="text-[14px] leading-[20px] text-muted-foreground">
                  {row.label}
                </span>
                <span className="text-[14px] font-semibold leading-[20px] text-[#1E2235] text-right">
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-[12px] bg-background px-3.5 py-3 flex flex-col gap-1.5">
            <p className="text-[12px] font-semibold leading-[16px] text-muted-foreground">
              Tujuan kegiatan
            </p>
            <p className="text-[14px] leading-[20px] text-[#1E2235]">
              {kegiatan.tujuan}
            </p>
          </div>
        </Card>

        {/* Progres Observasi berbasis Progress shadcn/ui */}
        <Card className="rounded-[16px] p-4 gap-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235]">
              Observasi tercatat
            </p>
            <p className="text-[12px] leading-[16px] text-muted-foreground">
              {observedCount} dari {pesertaAnak.length} anak
            </p>
          </div>
          <Progress value={Math.max(progressPercent, observedCount > 0 ? 8 : 0)} />
        </Card>

        {/* Daftar Peserta */}
        <section className="flex flex-col gap-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold leading-[24px] text-[#1E2235]">
              Peserta ({pesertaAnak.length})
            </h2>
            {pesertaAnak.length > 3 ? (
              <button
                type="button"
                onClick={() => setShowAllPeserta((prev) => !prev)}
                className="text-[14px] font-semibold leading-[20px] text-[#4E61F6] hover:underline cursor-pointer"
              >
                {showAllPeserta ? "Tutup sebagian" : "Lihat semua"}
              </button>
            ) : null}
          </div>

          <div className="flex flex-col gap-[10px]">
            {visiblePeserta.map((anak) => {
              const isObserved = observedIds.has(anak.id);
              return (
                <KartuAnak
                  key={anak.id}
                  inisial={anak.inisial}
                  nama={anak.nama}
                  keterangan={
                    isObserved ? "Sudah diobservasi" : "Belum diobservasi"
                  }
                  onClick={() =>
                    router.push(
                      `/observasi/catat?kegiatan=${kegiatan.id}&anak=${anak.id}`
                    )
                  }
                />
              );
            })}
          </div>
        </section>
      </div>

      {/* Footer 2 Tombol */}
      <footer className="bg-card border-t border-border px-5 pt-4 pb-7 flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={() => router.push(`/kegiatan/tambah?edit=${kegiatan.id}`)}
          className="flex-1 border-primary text-primary hover:bg-secondary/60"
        >
          Ubah
        </Button>
        <Button
          type="button"
          size="default"
          onClick={() => router.push(`/observasi/catat?kegiatan=${kegiatan.id}`)}
          className="flex-1"
        >
          Catat Observasi
        </Button>
      </footer>

      {/* Layar 2.8 Menu Aksi Kegiatan berbasis Sheet shadcn/ui */}
      <Sheet open={showActionMenu} onOpenChange={setShowActionMenu}>
        <SheetContent side="bottom" className="px-5 pt-3 pb-7 gap-2.5">
          <div className="flex justify-center">
            <div className="h-1 w-10 rounded-full bg-border" />
          </div>
          <SheetHeader className="text-left">
            <SheetTitle className="text-[16px]">Aksi kegiatan</SheetTitle>
          </SheetHeader>
          <button
            type="button"
            onClick={() => {
              setShowActionMenu(false);
              router.push(`/observasi/catat?kegiatan=${kegiatan.id}`);
            }}
            className="w-full text-left px-3.5 py-3 rounded-[12px] text-[15px] font-medium text-[#1E2235] hover:bg-background cursor-pointer"
          >
            Catat observasi anak
          </button>
          <button
            type="button"
            onClick={() => {
              setShowActionMenu(false);
              router.push(`/kegiatan/tambah?edit=${kegiatan.id}`);
            }}
            className="w-full text-left px-3.5 py-3 rounded-[12px] text-[15px] font-medium text-[#1E2235] hover:bg-background cursor-pointer"
          >
            Ubah data kegiatan
          </button>
          <button
            type="button"
            onClick={() => {
              setShowActionMenu(false);
              setShowDeleteConfirm(true);
            }}
            className="w-full text-left px-3.5 py-3 rounded-[12px] text-[15px] font-semibold text-destructive hover:bg-[#FDECEC] cursor-pointer"
          >
            Hapus kegiatan
          </button>
        </SheetContent>
      </Sheet>

      {/* Layar 2.9 Konfirmasi Hapus Kegiatan berbasis Dialog shadcn/ui */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Hapus kegiatan ini?</DialogTitle>
            <DialogDescription>
              Kegiatan &ldquo;{kegiatan.judul}&rdquo; akan dihapus dari daftar. Tindakan
              ini tidak bisa dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2.5 sm:flex-col">
            <Button
              type="button"
              variant="destructive"
              fullWidth
              onClick={handleDelete}
            >
              Ya, Hapus Kegiatan
            </Button>
            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={() => setShowDeleteConfirm(false)}
            >
              Batal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MobileShell>
  );
}

export default function DetailKegiatanPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat detail kegiatan...
          </div>
        </MobileShell>
      }
    >
      <DetailKegiatanContent />
    </Suspense>
  );
}
