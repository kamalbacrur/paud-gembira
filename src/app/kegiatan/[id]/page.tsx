"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { MobileShell } from "@/components/ui/MobileShell";
import { KartuAnak } from "@/components/ui/KartuAnak";
import { Button } from "@/components/ui/Button";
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
      <div className="flex-1 overflow-y-auto px-[20px] pt-[4px] pb-[20px] flex flex-col gap-[16px]">
        {/* Info Kegiatan */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[12px]">
          <div className="flex items-center gap-[8px]">
            {kegiatan.isToday ? (
              <span className="h-[32px] px-[14px] rounded-[8px] bg-[#0095FF] text-white text-[12px] font-semibold inline-flex items-center justify-center">
                Hari ini
              </span>
            ) : null}
            <span className="h-[32px] px-[14px] rounded-[8px] bg-[#43B75D] text-white text-[12px] font-semibold inline-flex items-center justify-center">
              {kegiatan.status}
            </span>
          </div>

          <h2 className="text-[22px] font-bold leading-[30px] text-[#1E2235]">
            {kegiatan.judul}
          </h2>

          <div className="flex flex-col gap-[10px]">
            {[
              { label: "Tema", value: kegiatan.tema },
              { label: "Tanggal", value: kegiatan.tanggal },
              { label: "Waktu", value: kegiatan.waktu },
              { label: "Aspek", value: kegiatan.aspek },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-[12px]">
                <span className="text-[14px] leading-[20px] text-[#6B7085]">
                  {row.label}
                </span>
                <span className="text-[14px] font-semibold leading-[20px] text-[#1E2235] text-right">
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-[12px] bg-[#F7F8FA] px-[14px] py-[12px] flex flex-col gap-[6px]">
            <p className="text-[12px] font-semibold leading-[16px] text-[#6B7085]">
              Tujuan kegiatan
            </p>
            <p className="text-[14px] leading-[20px] text-[#1E2235]">
              {kegiatan.tujuan}
            </p>
          </div>
        </section>

        {/* Progres Observasi */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[10px]">
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-semibold leading-[20px] text-[#1E2235]">
              Observasi tercatat
            </p>
            <p className="text-[12px] leading-[16px] text-[#6B7085]">
              {observedCount} dari {pesertaAnak.length} anak
            </p>
          </div>
          <div className="w-full h-[8px] rounded-[8px] bg-[#EDEFFE] overflow-hidden">
            <div
              className="h-full bg-[#4E61F6] rounded-[8px] transition-all"
              style={{ width: `${Math.max(progressPercent, 8)}%` }}
            />
          </div>
        </section>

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
      <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px] flex items-center gap-[12px]">
        <button
          type="button"
          onClick={() => router.push(`/kegiatan/tambah?edit=${kegiatan.id}`)}
          className="flex-1 h-[40px] rounded-[12px] border-[1.5px] border-[#4E61F6] text-[14px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE]/50 transition-colors cursor-pointer"
        >
          Ubah
        </button>
        <button
          type="button"
          onClick={() => router.push(`/observasi/catat?kegiatan=${kegiatan.id}`)}
          className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white hover:bg-[#3D50E0] transition-colors cursor-pointer"
        >
          Catat Observasi
        </button>
      </footer>

      {/* Layar 2.8 Menu Aksi Kegiatan (Bottom Sheet) */}
      {showActionMenu ? (
        <div
          className="absolute inset-0 z-40 flex flex-col justify-end bg-[rgba(14,16,32,0.45)]"
          onClick={() => setShowActionMenu(false)}
        >
          <div
            className="w-full rounded-t-[24px] bg-white px-[20px] pt-[12px] pb-[28px] flex flex-col gap-[12px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center">
              <div className="h-[4px] w-[40px] rounded-[2px] bg-[#E6E8EE]" />
            </div>
            <h3 className="text-[16px] font-semibold text-[#1E2235]">
              Aksi kegiatan
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowActionMenu(false);
                router.push(`/observasi/catat?kegiatan=${kegiatan.id}`);
              }}
              className="w-full text-left px-[14px] py-[12px] rounded-[12px] text-[15px] font-medium text-[#1E2235] hover:bg-[#F7F8FA] cursor-pointer"
            >
              Catat observasi anak
            </button>
            <button
              type="button"
              onClick={() => {
                setShowActionMenu(false);
                router.push(`/kegiatan/tambah?edit=${kegiatan.id}`);
              }}
              className="w-full text-left px-[14px] py-[12px] rounded-[12px] text-[15px] font-medium text-[#1E2235] hover:bg-[#F7F8FA] cursor-pointer"
            >
              Ubah data kegiatan
            </button>
            <button
              type="button"
              onClick={() => {
                setShowActionMenu(false);
                setShowDeleteConfirm(true);
              }}
              className="w-full text-left px-[14px] py-[12px] rounded-[12px] text-[15px] font-semibold text-[#EE443F] hover:bg-[#FDECEC] cursor-pointer"
            >
              Hapus kegiatan
            </button>
          </div>
        </div>
      ) : null}

      {/* Layar 2.9 Konfirmasi Hapus Kegiatan */}
      {showDeleteConfirm ? (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center px-[20px] bg-[rgba(14,16,32,0.45)]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full rounded-[20px] bg-white p-[20px] flex flex-col gap-[14px]">
            <h3 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
              Hapus kegiatan ini?
            </h3>
            <p className="text-[14px] leading-[20px] text-[#6B7085]">
              Kegiatan &ldquo;{kegiatan.judul}&rdquo; akan dihapus dari daftar. Tindakan
              ini tidak bisa dibatalkan.
            </p>
            <div className="flex flex-col gap-[10px] pt-[4px]">
              <button
                type="button"
                onClick={handleDelete}
                className="h-[44px] w-full rounded-[12px] bg-[#EE443F] text-white text-[15px] font-semibold hover:bg-[#D63631] cursor-pointer"
              >
                Ya, Hapus Kegiatan
              </button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDeleteConfirm(false)}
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
