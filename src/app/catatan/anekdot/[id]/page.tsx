"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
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

      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[24px] flex flex-col gap-[12px]">
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[14px]">
          {/* Identitas Anak */}
          <div className="flex items-center gap-[12px]">
            <div className="size-[40px] rounded-full bg-[#4E61F6] text-white text-[16px] font-semibold flex items-center justify-center shrink-0">
              {anak.inisial}
            </div>
            <div>
              <p className="text-[15px] font-semibold leading-[20px] text-[#0E0E0E]">
                {anak.nama}
              </p>
              <p className="text-[12px] leading-[16px] text-[#6B7085]">
                {anak.kelas} · {anak.usia}
              </p>
            </div>
          </div>

          {/* Info Waktu & Tempat */}
          {isEditing ? (
            <div className="flex flex-col gap-[12px]">
              <div className="grid grid-cols-2 gap-[10px]">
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
            <div className="flex flex-col gap-[10px]">
              {[
                {
                  label: "Tanggal",
                  value: formatIsoDateToId(item.tanggal) || item.tanggal,
                },
                { label: "Waktu", value: item.waktu },
                { label: "Tempat", value: item.tempat },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-[12px]">
                  <span className="text-[14px] text-[#6B7085]">{row.label}</span>
                  <span className="text-[14px] font-semibold text-[#1E2235]">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Kejadian */}
          <div className="rounded-[12px] bg-[#F7F8FA] p-[14px] flex flex-col gap-[6px]">
            <p className="text-[12px] font-semibold leading-[16px] text-[#6B7085]">
              Kejadian
            </p>
            {isEditing ? (
              <textarea
                rows={4}
                value={draftUraian}
                onChange={(e) => setDraftUraian(e.target.value)}
                className="w-full rounded-[8px] border border-[#4E61F6] bg-white p-[10px] text-[14px] leading-[20px] text-[#1E2235] focus:outline-none"
              />
            ) : (
              <p className="text-[14px] leading-[20px] text-[#1E2235]">
                {item.uraianKejadian}
              </p>
            )}
          </div>

          {/* Badges Aspek */}
          <div className="flex flex-wrap gap-[8px]">
            {item.aspekTags.map((tag) => (
              <span
                key={tag}
                className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[11px] font-semibold inline-flex items-center"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Tindak lanjut */}
          <div className="rounded-[12px] bg-[#F7F8FA] p-[14px] flex flex-col gap-[6px]">
            <p className="text-[12px] font-semibold leading-[16px] text-[#6B7085]">
              Tindak lanjut
            </p>
            {isEditing ? (
              <textarea
                rows={2}
                value={draftTindakLanjut}
                onChange={(e) => setDraftTindakLanjut(e.target.value)}
                className="w-full rounded-[8px] border border-[#4E61F6] bg-white p-[10px] text-[14px] leading-[20px] text-[#1E2235] focus:outline-none"
              />
            ) : (
              <p className="text-[14px] leading-[20px] text-[#1E2235]">
                {item.analisisGuru}
              </p>
            )}
          </div>
        </section>

        <p className="text-[12px] leading-[16px] text-[#6B7085]">
          Terakhir diubah oleh {item.updatedBy} · {item.updatedAtLabel}
        </p>
      </div>

      {/* Layar 3.8 Snackbar Perubahan catatan tersimpan */}
      {showSnackbar ? (
        <div className="mx-[20px] mb-[12px] h-[48px] rounded-[12px] bg-[#1E2235] px-[16px] flex items-center justify-between text-white">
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
      <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px] flex items-center gap-[12px]">
        {isEditing ? (
          <>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="flex-1 h-[40px] rounded-[12px] border-[1.5px] border-[#E5E7EA] text-[14px] font-semibold text-[#131927] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white cursor-pointer"
            >
              Simpan Perubahan
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowDeleteDialog(true)}
              className="flex-1 h-[40px] rounded-[12px] border-[1.5px] border-[#EE443F] text-[14px] font-semibold text-[#EE443F] hover:bg-[#FDECEC] transition-colors cursor-pointer"
            >
              Hapus
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftTanggal(normalizeIsoDateForPicker(item.tanggal));
                setDraftWaktu(normalizeTimeForPicker(item.waktu));
                setDraftTempat(item.tempat);
                setDraftUraian(item.uraianKejadian);
                setDraftTindakLanjut(item.analisisGuru);
                setIsEditing(true);
              }}
              className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white hover:bg-[#3D50E0] transition-colors cursor-pointer"
            >
              Ubah Catatan
            </button>
          </>
        )}
      </footer>

      {/* Layar 3.9 PopUp Hapus catatan ini? */}
      {showDeleteDialog ? (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center px-[20px] bg-[rgba(14,16,32,0.45)]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full rounded-[20px] bg-white p-[20px] flex flex-col gap-[12px]">
            <h3 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
              Hapus catatan ini?
            </h3>
            <p className="text-[14px] leading-[20px] text-[#6B7085]">
              Catatan anekdot milik {anak.nama} akan dihapus permanen dan tidak muncul
              lagi di draf rapor.
            </p>
            <div className="flex flex-col gap-[10px] pt-[4px]">
              <button
                type="button"
                onClick={handleDelete}
                className="h-[44px] w-full rounded-[12px] bg-[#EE443F] text-white text-[15px] font-semibold hover:bg-[#D63631] cursor-pointer"
              >
                Ya, Hapus Catatan
              </button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDeleteDialog(false)}
              >
                Batal
              </Button>
            </div>
          </div>
        </div>
      ) : null}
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
