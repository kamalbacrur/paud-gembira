"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  findAnakById,
  loadAnekdotList,
  saveAnekdotList,
  type AnekdotItem,
} from "@/lib/data/guruStore";
import {
  deleteAnekdotInSupabase,
  updateAnekdotInSupabase,
} from "@/lib/supabase/syncService";
import { formatIsoDateToId, getWibIsoDate } from "@/lib/utils/wibDate";

function normalizeIsoDateForPicker(raw?: string): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return raw.trim();
  return getWibIsoDate();
}

function normalizeTimeForPicker(raw?: string): string {
  if (!raw) return "08:00";
  const cleaned = raw.trim().replace(".", ":").slice(0, 5);
  return /^\d{2}:\d{2}$/.test(cleaned) ? cleaned : "08:00";
}

function DetailAnekdotContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [item, setItem] = useState<AnekdotItem | null>(() => {
    const list = loadAnekdotList();
    return list.find((a) => a.id === params.id) ?? list[0] ?? null;
  });

  const [isEditing, setIsEditing] = useState(false);
  const [draftTanggal, setDraftTanggal] = useState(() =>
    normalizeIsoDateForPicker(item?.tanggal)
  );
  const [draftWaktu, setDraftWaktu] = useState(() =>
    normalizeTimeForPicker(item?.waktu)
  );
  const [draftTempat, setDraftTempat] = useState(item?.tempat ?? "");
  const [draftUraian, setDraftUraian] = useState(item?.uraianKejadian ?? "");
  const [draftTindakLanjut, setDraftTindakLanjut] = useState(
    item?.analisisGuru ?? ""
  );
  const [previousSnapshot, setPreviousSnapshot] = useState<AnekdotItem | null>(
    null
  );
  const [showSnackbar, setShowSnackbar] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  if (!item) {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center gap-[10px] px-[20px]">
          <p className="text-[16px] font-semibold text-[#1E2235]">
            Catatan tidak ditemukan
          </p>
          <Link href="/catatan?tab=anekdot" className="text-[14px] font-semibold text-[#4E61F6]">
            Kembali ke Catatan
          </Link>
        </div>
      </MobileShell>
    );
  }

  const anak =
    findAnakById(item.anakId);

  const handleSaveEdit = async () => {
    if (!draftUraian.trim()) return;
    setPreviousSnapshot(item);
    const tanggalIso = draftTanggal.trim() || normalizeIsoDateForPicker(item.tanggal);
    const waktuDisplay = (draftWaktu.trim() || "08:00").replace(":", ".");
    const tempatClean = draftTempat.trim() || item.tempat;
    const updated: AnekdotItem = {
      ...item,
      tanggal: tanggalIso,
      waktu: waktuDisplay,
      waktuLabel: `${formatIsoDateToId(tanggalIso)} · ${waktuDisplay}`,
      tempat: tempatClean,
      uraianKejadian: draftUraian.trim(),
      analisisGuru: draftTindakLanjut.trim(),
    };
    await updateAnekdotInSupabase(
      updated.id,
      updated.uraianKejadian,
      updated.analisisGuru,
      {
        tanggal: updated.tanggal,
        waktu: updated.waktu,
        tempat: updated.tempat,
      }
    );
    const nextList = loadAnekdotList().map((a) =>
      a.id === updated.id ? updated : a
    );
    saveAnekdotList(nextList);
    setItem(updated);
    setIsEditing(false);
    setShowSnackbar(true);
  };

  const handleUndo = async () => {
    if (!previousSnapshot) return;
    await updateAnekdotInSupabase(
      previousSnapshot.id,
      previousSnapshot.uraianKejadian,
      previousSnapshot.analisisGuru,
      {
        tanggal: previousSnapshot.tanggal,
        waktu: previousSnapshot.waktu,
        tempat: previousSnapshot.tempat,
      }
    );
    const nextList = loadAnekdotList().map((a) =>
      a.id === previousSnapshot.id ? previousSnapshot : a
    );
    saveAnekdotList(nextList);
    setItem(previousSnapshot);
    setDraftTanggal(normalizeIsoDateForPicker(previousSnapshot.tanggal));
    setDraftWaktu(normalizeTimeForPicker(previousSnapshot.waktu));
    setDraftTempat(previousSnapshot.tempat);
    setDraftUraian(previousSnapshot.uraianKejadian);
    setDraftTindakLanjut(previousSnapshot.analisisGuru);
    setShowSnackbar(false);
  };

  const handleDelete = async () => {
    await deleteAnekdotInSupabase(item.id);
    const remaining = loadAnekdotList().filter((a) => a.id !== item.id);
    saveAnekdotList(remaining);
    router.push("/catatan?tab=anekdot");
  };

  return (
    <MobileShell>
      {/* Header 3.7 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[12px]">
        <Link
          href="/catatan?tab=anekdot"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Catatan Anekdot
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-1 pb-6 flex flex-col gap-3">
        <Card className="rounded-[16px] p-4 gap-3.5">
          {/* Identitas Anak */}
          <div className="flex items-center gap-3">
            <Avatar className="size-10 shrink-0">
              <AvatarFallback className="bg-primary text-primary-foreground text-[15px] font-semibold">
                {anak.inisial}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-[15px] font-semibold leading-[20px] text-foreground">
                {anak.nama}
              </p>
              <p className="text-[12px] leading-[16px] text-muted-foreground">
                {anak.kelas} · {anak.usia}
              </p>
            </div>
          </div>

          {/* Info Waktu & Tempat */}
          {isEditing ? (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  label="Tanggal"
                  type="date"
                  value={draftTanggal}
                  onChange={(e) => setDraftTanggal(e.target.value)}
                />
                <Input
                  label="Waktu"
                  type="time"
                  value={draftWaktu}
                  onChange={(e) => setDraftWaktu(e.target.value)}
                />
              </div>
              <Input
                label="Tempat"
                value={draftTempat}
                onChange={(e) => setDraftTempat(e.target.value)}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {[
                {
                  label: "Tanggal",
                  value: formatIsoDateToId(item.tanggal) || item.tanggal,
                },
                { label: "Waktu", value: item.waktu },
                { label: "Tempat", value: item.tempat },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <span className="text-[14px] text-muted-foreground">{row.label}</span>
                  <span className="text-[14px] font-semibold text-[#1E2235]">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Kejadian */}
          <div className="rounded-[12px] bg-background p-3.5 flex flex-col gap-1.5">
            <p className="text-[12px] font-semibold leading-[16px] text-muted-foreground">
              Kejadian
            </p>
            {isEditing ? (
              <Textarea
                rows={4}
                value={draftUraian}
                onChange={(e) => setDraftUraian(e.target.value)}
              />
            ) : (
              <p className="text-[14px] leading-[20px] text-[#1E2235]">
                {item.uraianKejadian}
              </p>
            )}
          </div>

          {/* Badges Aspek */}
          <div className="flex flex-wrap gap-2">
            {item.aspekTags.map((tag) => (
              <Badge key={tag} variant="secondary" className="rounded-[8px]">
                {tag}
              </Badge>
            ))}
          </div>

          {/* Tindak lanjut */}
          <div className="rounded-[12px] bg-background p-3.5 flex flex-col gap-1.5">
            <p className="text-[12px] font-semibold leading-[16px] text-muted-foreground">
              Tindak lanjut
            </p>
            {isEditing ? (
              <Textarea
                rows={2}
                value={draftTindakLanjut}
                onChange={(e) => setDraftTindakLanjut(e.target.value)}
              />
            ) : (
              <p className="text-[14px] leading-[20px] text-[#1E2235]">
                {item.analisisGuru}
              </p>
            )}
          </div>
        </Card>

        <p className="text-[12px] leading-[16px] text-muted-foreground">
          Terakhir diubah oleh {item.updatedBy} · {item.updatedAtLabel}
        </p>
      </div>

      {/* Layar 3.8 Snackbar Perubahan catatan tersimpan */}
      {showSnackbar ? (
        <div className="mx-5 mb-3 h-12 rounded-[12px] bg-[#1E2235] px-4 flex items-center justify-between text-white">
          <span className="text-[14px] leading-[20px]">
            Perubahan catatan tersimpan
          </span>
          <button
            type="button"
            onClick={handleUndo}
            className="text-[14px] font-semibold text-[#8E9BFF] hover:underline cursor-pointer"
          >
            Urungkan
          </button>
        </div>
      ) : null}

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
              onClick={handleSaveEdit}
              className="flex-1"
            >
              Simpan Perubahan
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setShowDeleteDialog(true)}
              className="flex-1 border-destructive text-destructive hover:bg-[#FDECEC]"
            >
              Hapus
            </Button>
            <Button
              type="button"
              size="default"
              onClick={() => {
                setDraftTanggal(normalizeIsoDateForPicker(item.tanggal));
                setDraftWaktu(normalizeTimeForPicker(item.waktu));
                setDraftTempat(item.tempat);
                setDraftUraian(item.uraianKejadian);
                setDraftTindakLanjut(item.analisisGuru);
                setIsEditing(true);
              }}
              className="flex-1"
            >
              Ubah Catatan
            </Button>
          </>
        )}
      </footer>

      {/* Layar 3.9 Dialog Hapus catatan berbasis shadcn/ui */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Hapus catatan ini?</DialogTitle>
            <DialogDescription>
              Catatan anekdot milik {anak.nama} akan dihapus permanen dan tidak muncul
              lagi di draf rapor.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2.5 sm:flex-col">
            <Button
              type="button"
              variant="destructive"
              fullWidth
              onClick={handleDelete}
            >
              Ya, Hapus Catatan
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

export default function DetailAnekdotPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat detail catatan...
          </div>
        </MobileShell>
      }
    >
      <DetailAnekdotContent />
    </Suspense>
  );
}
