"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { Textarea } from "@/components/ui/textarea";
import {
  findAnakById,
  loadKaryaList,
  saveKaryaList,
  type HasilKaryaItem,
} from "@/lib/data/guruStore";
import {
  deleteKaryaInSupabase,
  updateKaryaInSupabase,
} from "@/lib/supabase/syncService";

function DetailKaryaContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [karya, setKarya] = useState<HasilKaryaItem | null>(() => {
    const list = loadKaryaList();
    return list.find((k) => k.id === params.id) ?? list[0] ?? null;
  });
  const [isEditing, setIsEditing] = useState(false);
  const [draftKet, setDraftKet] = useState(karya?.keterangan ?? "");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  if (!karya) {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center gap-[10px]">
          <p className="text-[16px] font-semibold text-[#1E2235]">
            Hasil karya tidak ditemukan
          </p>
          <Link href="/catatan?tab=karya" className="text-[14px] font-semibold text-[#4E61F6]">
            Kembali ke Galeri
          </Link>
        </div>
      </MobileShell>
    );
  }

  const anak = findAnakById(karya.anakId);

  const handleSaveNote = async () => {
    const updated = { ...karya, keterangan: draftKet.trim() };
    await updateKaryaInSupabase(updated.id, updated.keterangan);
    const nextList = loadKaryaList().map((k) =>
      k.id === updated.id ? updated : k
    );
    saveKaryaList(nextList);
    setKarya(updated);
    setIsEditing(false);
  };

  const handleDelete = async () => {
    await deleteKaryaInSupabase(karya.id);
    const remaining = loadKaryaList().filter((k) => k.id !== karya.id);
    saveKaryaList(remaining);
    router.push("/catatan?tab=karya");
  };

  return (
    <MobileShell>
      {/* Header 3.13 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <Link
          href="/catatan?tab=karya"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Hasil Karya
        </h1>
        <button
          type="button"
          onClick={() => setShowDeleteDialog(true)}
          aria-label="Hapus karya"
          className="size-[34px] rounded-full flex items-center justify-center text-[#EE443F] hover:bg-[#FDECEC] cursor-pointer"
        >
          <Trash2 className="size-[18px]" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[24px] flex flex-col gap-[16px]">
        {/* Foto Karya */}
        <div className="h-[240px] w-full rounded-[16px] bg-[#EEF0FE] border border-[#E6E8EE] overflow-hidden flex items-center justify-center">
          {karya.previewUrl ? (
            <img
              src={karya.previewUrl}
              alt={karya.judulKarya}
              className="size-full object-cover"
            />
          ) : (
            <img src="/icons/media-image.svg" alt="" width={48} height={48} />
          )}
        </div>

        <h2 className="text-[22px] font-bold leading-[30px] text-[#1E2235]">
          {karya.judulKarya}
        </h2>

        <div className="flex items-center gap-3">
          <Avatar className="size-8 shrink-0">
            <AvatarFallback className="bg-primary text-primary-foreground text-[12px] font-semibold">
              {anak.inisial}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-[14px] font-semibold text-[#1E2235]">{anak.nama}</p>
            <p className="text-[12px] text-muted-foreground">
              Diunggah {karya.tanggalLabel} · {karya.ukuranLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="rounded-[8px]">
            {karya.aspek}
          </Badge>
        </div>

        {/* Catatan Guru */}
        <Card className="rounded-[12px] p-3.5 gap-1.5">
          <p className="text-[12px] font-semibold text-muted-foreground">Catatan guru</p>
          {isEditing ? (
            <Textarea
              rows={3}
              value={draftKet}
              onChange={(e) => setDraftKet(e.target.value)}
            />
          ) : (
            <p className="text-[14px] leading-[20px] text-[#1E2235]">
              {karya.keterangan}
            </p>
          )}
        </Card>
      </div>

      {/* Footer 2 Tombol */}
      <footer className="bg-card border-t border-border px-5 pt-4 pb-7 flex items-center gap-3">
        {isEditing ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setIsEditing(false)}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              type="button"
              size="default"
              onClick={handleSaveNote}
              className="flex-1"
            >
              Simpan
            </Button>
          </>
        ) : (
          <>
            <Button
              asChild
              variant="outline"
              size="default"
              className="flex-1 border-primary text-primary hover:bg-secondary/60"
            >
              <a href={karya.previewUrl ?? "#"} download={karya.namaFile}>
                Unduh
              </a>
            </Button>
            <Button
              type="button"
              size="default"
              onClick={() => {
                setDraftKet(karya.keterangan);
                setIsEditing(true);
              }}
              className="flex-1"
            >
              Ubah Keterangan
            </Button>
          </>
        )}
      </footer>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Hapus dokumentasi karya?</DialogTitle>
            <DialogDescription>
              Hasil karya &ldquo;{karya.judulKarya}&rdquo; milik {anak.nama} akan
              dihapus permanen dari galeri.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2.5 sm:flex-col">
            <Button
              type="button"
              variant="destructive"
              fullWidth
              onClick={handleDelete}
            >
              Ya, Hapus Karya
            </Button>
            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={() => setShowDeleteDialog(false)}
            >
              Batal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MobileShell>
  );
}

export default function DetailHasilKaryaPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat hasil karya...
          </div>
        </MobileShell>
      }
    >
      <DetailKaryaContent />
    </Suspense>
  );
}
