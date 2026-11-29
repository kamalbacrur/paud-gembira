"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { MobileShell } from "@/components/ui/MobileShell";
import {
  findAnakById,
  loadKaryaList,
  saveKaryaList,
  type HasilKaryaItem,
} from "@/lib/data/guruStore";
import { updateKaryaInSupabase } from "@/lib/supabase/syncService";

function DetailKaryaContent() {
  const params = useParams<{ id: string }>();

  const [karya, setKarya] = useState<HasilKaryaItem | null>(() => {
    const list = loadKaryaList();
    return list.find((k) => k.id === params.id) ?? list[0] ?? null;
  });
  const [isEditing, setIsEditing] = useState(false);
  const [draftKet, setDraftKet] = useState(karya?.keterangan ?? "");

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

  const anak =
    findAnakById(karya.anakId);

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

        <div className="flex items-center gap-[12px]">
          <div className="size-[32px] rounded-full bg-[#4E61F6] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
            {anak.inisial}
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[#1E2235]">{anak.nama}</p>
            <p className="text-[12px] text-[#6B7085]">
              Diunggah {karya.tanggalLabel} · {karya.ukuranLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-[8px]">
          <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[11px] font-semibold inline-flex items-center">
            {karya.aspek}
          </span>
        </div>

        {/* Catatan Guru */}
        <div className="rounded-[12px] bg-white border border-[#E6E8EE] p-[14px] flex flex-col gap-[6px]">
          <p className="text-[12px] font-semibold text-[#6B7085]">Catatan guru</p>
          {isEditing ? (
            <textarea
              rows={3}
              value={draftKet}
              onChange={(e) => setDraftKet(e.target.value)}
              className="w-full rounded-[8px] border border-[#4E61F6] p-[10px] text-[14px] leading-[20px] text-[#1E2235] focus:outline-none"
            />
          ) : (
            <p className="text-[14px] leading-[20px] text-[#1E2235]">
              {karya.keterangan}
            </p>
          )}
        </div>
      </div>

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
              onClick={handleSaveNote}
              className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white cursor-pointer"
            >
              Simpan
            </button>
          </>
        ) : (
          <>
            <a
              href={karya.previewUrl ?? "#"}
              download={karya.namaFile}
              className="flex-1 h-[40px] rounded-[12px] border-[1.5px] border-[#4E61F6] text-[14px] font-semibold text-[#4E61F6] inline-flex items-center justify-center hover:bg-[#EEF0FE]/50"
            >
              Unduh
            </a>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white hover:bg-[#3D50E0] cursor-pointer"
            >
              Ubah Keterangan
            </button>
          </>
        )}
      </footer>
    </MobileShell>
  );
}

export default function DetailKaryaPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat detail karya...
          </div>
        </MobileShell>
      }
    >
      <DetailKaryaContent />
    </Suspense>
  );
}
