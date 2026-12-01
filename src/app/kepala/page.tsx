"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquareWarning,
  X,
  ZoomIn,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { PortofolioKaryaModal } from "@/components/desktop/PortofolioKaryaModal";
import { Button } from "@/components/ui/Button";
import {
  loadAnakList,
  loadRaporList,
  normalizeJenisKelamin,
  saveRaporList,
  type AnakItem,
  type RaporItem,
} from "@/lib/data/guruStore";
import type { KelasCmsItem } from "@/lib/data/cmsStore";
import {
  fetchKelasCmsFromSupabase,
  fetchPortofolioKaryaAnakFromSupabase,
  hydrateGuruDataFromSupabase,
  syncRaporToSupabase,
  type PortofolioKaryaDetailItem,
} from "@/lib/supabase/syncService";
import { loadActiveUserProfile } from "@/lib/auth/sessionProfile";
import { getWibDateTimeLabel } from "@/lib/utils/wibDate";

export default function DasborKepalaPage() {
  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [raporList, setRaporList] = useState<RaporItem[]>(() => loadRaporList());
  const [kelasList, setKelasList] = useState<KelasCmsItem[]>([]);
  const [kelasFilter, setKelasFilter] = useState<string>("Semua");
  const [statusFilter, setStatusFilter] = useState<string>("Semua");

  const [selectedRapor, setSelectedRapor] = useState<RaporItem | null>(null);
  const [reviewTab, setReviewTab] = useState<"narasi" | "karya">("narasi");
  const [reviewKaryaList, setReviewKaryaList] = useState<
    PortofolioKaryaDetailItem[]
  >([]);
  const [isLoadingReviewKarya, setIsLoadingReviewKarya] = useState(false);
  const [zoomKarya, setZoomKarya] = useState<PortofolioKaryaDetailItem | null>(
    null
  );

  // Modal Portofolio Penuh (dengan QR & WA) jika diklik langsung dari baris tabel
  const [portofolioAnak, setPortofolioAnak] = useState<AnakItem | null>(null);

  const [revisiNote, setRevisiNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([hydrateGuruDataFromSupabase(), fetchKelasCmsFromSupabase()])
      .then(([hydrated, kRows]) => {
        if (hydrated) {
          setAnakList(loadAnakList());
          setRaporList(loadRaporList());
        }
        setKelasList(kRows);
      })
      .catch(() => {});
  }, []);

  const getAnak = (id: number): AnakItem =>
    anakList.find((a) => a.id === id) ?? {
      id,
      inisial: "AN",
      nama: `Anak #${id}`,
      kelas: "Kelas A",
      usia: "-",
    };

  const getGuruMengajar = (namaKelas: string): string => {
    const matched = kelasList.find(
      (k) => k.namaKelas.toLowerCase() === namaKelas.toLowerCase()
    );
    return matched?.guruMengajar && matched.guruMengajar !== "Belum ditentukan"
      ? matched.guruMengajar
      : "Guru Mengajar";
  };

  const openReviewModal = (item: RaporItem, initialTab: "narasi" | "karya") => {
    setSelectedRapor(item);
    setReviewTab(initialTab);
    setRevisiNote(item.catatanKepala ?? "");
    setNoteError("");
    setReviewKaryaList([]);
    setIsLoadingReviewKarya(true);
    fetchPortofolioKaryaAnakFromSupabase(item.anakId)
      .then((rows) => setReviewKaryaList(rows))
      .catch(() => {})
      .finally(() => setIsLoadingReviewKarya(false));
  };

  const updateRaporStatus = (updated: RaporItem, message: string) => {
    const next = raporList.map((r) =>
      r.anakId === updated.anakId ? updated : r
    );
    saveRaporList(next);
    setRaporList(next);
    syncRaporToSupabase(updated)
      .then(() => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("pg-notifikasi-updated"));
        }
      })
      .catch(() => {});
    setSelectedRapor(null);
    setShowApproveConfirm(false);
    setRevisiNote("");
    setBanner(message);
  };

  const handleSendRevision = () => {
    if (!selectedRapor) return;
    if (!revisiNote.trim()) {
      setReviewTab("narasi");
      setNoteError(
        "Tulis catatan revisi agar guru mengajar tahu bagian mana yang perlu diperbaiki."
      );
      return;
    }
    const anak = getAnak(selectedRapor.anakId);
    updateRaporStatus(
      {
        ...selectedRapor,
        status: "revisi",
        catatanKepala: revisiNote.trim(),
      },
      `Catatan revisi untuk rapor ${anak.nama} berhasil dikirim ke ${getGuruMengajar(anak.kelas)}.`
    );
  };

  const handleApprove = () => {
    if (!selectedRapor) return;
    const anak = getAnak(selectedRapor.anakId);
    const kepalaProfile = loadActiveUserProfile("kepala_paud");
    updateRaporStatus(
      {
        ...selectedRapor,
        status: "disetujui",
        disetujuiOleh: kepalaProfile.nama,
        tanggalDisetujui: getWibDateTimeLabel() || "Hari ini",
        catatanKepala: undefined,
      },
      `Rapor ${anak.nama} berhasil disetujui dan siap diunduh PDF.`
    );
  };

  // Perhitungan alur rapor akurat: "Perlu Ditinjau" hanya yang sudah diajukan oleh Guru
  const menungguCount = raporList.filter((r) => r.status === "diajukan").length;
  const disetujuiCount = raporList.filter((r) => r.status === "disetujui").length;
  const revisiCount = raporList.filter((r) => r.status === "revisi").length;

  const kelasNames =
    kelasList.length > 0
      ? kelasList.map((k) => k.namaKelas)
      : Array.from(new Set(anakList.map((a) => a.kelas)));

  const filteredRapor = raporList.filter((item) => {
    const anak = getAnak(item.anakId);
    if (kelasFilter !== "Semua" && anak.kelas !== kelasFilter) return false;
    if (statusFilter === "diajukan" && item.status !== "diajukan") return false;
    if (statusFilter === "disetujui" && item.status !== "disetujui") return false;
    if (statusFilter === "revisi" && item.status !== "revisi") return false;
    if (
      statusFilter === "belum" &&
      (item.status === "diajukan" ||
        item.status === "disetujui" ||
        item.status === "revisi")
    ) {
      return false;
    }
    return true;
  });

  const getStatusBadge = (status: RaporItem["status"]) => {
    if (status === "disetujui") {
      return { label: "Disetujui", cls: "bg-[#E7F6EE] text-[#2B8A44]" };
    }
    if (status === "revisi") {
      return { label: "Perlu revisi", cls: "bg-[#FDECEC] text-[#EE443F]" };
    }
    if (status === "diajukan") {
      return { label: "Menunggu tinjauan", cls: "bg-[#EEF0FE] text-[#4E61F6]" };
    }
    if (status === "draf" || status === "siap_disusun") {
      return { label: "Draf guru", cls: "bg-[#E6F4FF] text-[#0095FF]" };
    }
    return { label: "Belum disusun", cls: "bg-[#F7F8FA] text-[#6B7085]" };
  };

  return (
    <DesktopShell
      role="kepala"
      title="Dasbor Kepala PAUD"
      subtitle="Pantau rapor naratif dan tinjau dokumentasi hasil karya siswa lintas kelas."
    >
      <div className="flex flex-col gap-[24px]">
        {banner ? (
          <div className="rounded-[12px] border-[1.5px] border-[#43B75D] bg-[#E7F6EE] px-[16px] py-[12px] flex items-center justify-between">
            <div className="flex items-center gap-[10px]">
              <CheckCircle2 className="size-[20px] text-[#2B8A44]" />
              <p className="text-[14px] font-semibold text-[#131927]">{banner}</p>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[#646464] cursor-pointer"
            >
              <X className="size-[16px]" />
            </button>
          </div>
        ) : null}

        {/* 4 Kartu Statistik Desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[16px]">
          {[
            {
              label: "Perlu Ditinjau (Diajukan)",
              value: menungguCount,
              accent: "text-[#4E61F6]",
            },
            {
              label: "Disetujui",
              value: disetujuiCount,
              accent: "text-[#2B8A44]",
            },
            {
              label: "Perlu Revisi",
              value: revisiCount,
              accent: "text-[#EE443F]",
            },
            {
              label: "Total Anak Aktif",
              value: anakList.length,
              accent: "text-[#1E2235]",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] flex flex-col gap-[6px]"
            >
              <p className="text-[13px] font-medium text-[#6B7085]">
                {stat.label}
              </p>
              <p className={`text-[28px] font-bold leading-[36px] ${stat.accent}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Tabel Tinjauan Rapor */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
          <div className="px-[20px] py-[16px] border-b border-[#E6E8EE] flex flex-wrap items-center justify-between gap-[12px]">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E2235]">
                Daftar Rapor Naratif &amp; Karya ·{" "}
                {kelasFilter === "Semua" ? "Semua Kelas" : kelasFilter}
              </h2>
              <p className="text-[13px] text-[#6B7085]">
                {kelasFilter === "Semua"
                  ? "Menampilkan seluruh siswa terdaftar lintas kelas."
                  : `Guru mengajar: ${getGuruMengajar(kelasFilter)}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-[8px]">
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                className="h-[38px] px-[12px] rounded-[10px] border border-[#E6E8EE] bg-white text-[13px] font-medium text-[#1E2235]"
              >
                <option value="Semua">Semua Kelas</option>
                {kelasNames.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-[38px] px-[12px] rounded-[10px] border border-[#E6E8EE] bg-white text-[13px] font-medium text-[#1E2235]"
              >
                <option value="Semua">Semua Status</option>
                <option value="diajukan">Menunggu Tinjauan</option>
                <option value="revisi">Perlu Revisi</option>
                <option value="disetujui">Disetujui</option>
                <option value="belum">Belum Diajukan</option>
              </select>

              <Link
                href="/kepala/tanda-tangan"
                className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-white text-[13px] font-semibold inline-flex items-center hover:bg-[#3D50E0]"
              >
                Tanda Tangani Massal
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                  <th className="py-[12px] px-[20px]">Nama Anak</th>
                  <th className="py-[12px] px-[16px]">Sumber Catatan Guru</th>
                  <th className="py-[12px] px-[16px]">Status Alur</th>
                  <th className="py-[12px] px-[20px] text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                {filteredRapor.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-[48px] px-[24px] text-center text-[#6B7085]"
                    >
                      Tidak ada data rapor untuk filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  filteredRapor.map((item) => {
                    const anak = getAnak(item.anakId);
                    const badge = getStatusBadge(item.status);
                    return (
                      <tr key={item.anakId} className="hover:bg-[#F7F8FA]/60">
                        <td className="py-[14px] px-[20px]">
                          <div className="flex items-center gap-[10px]">
                            <div className="size-[34px] rounded-full bg-[#4E61F6] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
                              {anak.inisial}
                            </div>
                            <div>
                              <p className="font-semibold text-[#1E2235]">
                                {anak.nama}
                              </p>
                              <p className="text-[12px] text-[#6B7085]">
                                {anak.kelas}
                                {anak.jenisKelamin
                                  ? ` · ${normalizeJenisKelamin(anak.jenisKelamin)}`
                                  : ""}{" "}
                                · Guru: {getGuruMengajar(anak.kelas)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-[14px] px-[16px] text-[#646464]">
                          <span>
                            {item.observasiCount} observasi · {item.anekdotCount}{" "}
                            anekdot ·{" "}
                          </span>
                          <button
                            type="button"
                            onClick={() => openReviewModal(item, "karya")}
                            className="font-semibold text-[#4E61F6] hover:underline cursor-pointer"
                          >
                            {item.karyaCount} karya
                          </button>
                        </td>
                        <td className="py-[14px] px-[16px]">
                          <span
                            className={`h-[26px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-[14px] px-[20px] text-right">
                          <div className="inline-flex items-center gap-[8px]">
                            <button
                              type="button"
                              onClick={() => setPortofolioAnak(anak)}
                              className="h-[34px] px-[12px] rounded-[8px] border border-[#4E61F6]/40 bg-[#EEF0FE]/45 text-[13px] font-semibold text-[#4E61F6] inline-flex items-center gap-[6px] hover:bg-[#EEF0FE] cursor-pointer"
                            >
                              <ImageIcon className="size-[14px]" />
                              <span>Karya ({item.karyaCount})</span>
                            </button>
                            <Link
                              href={`/rapor/${anak.id}/pdf?from=kepala`}
                              className="h-[34px] px-[12px] rounded-[8px] border border-[#E6E8EE] text-[13px] font-semibold text-[#1E2235] inline-flex items-center gap-[6px] hover:bg-[#F7F8FA]"
                            >
                              <Eye className="size-[14px]" />
                              <span>PDF</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => openReviewModal(item, "narasi")}
                              className="h-[34px] px-[14px] rounded-[8px] bg-[#4E61F6] text-white text-[13px] font-semibold hover:bg-[#3D50E0] cursor-pointer"
                            >
                              Tinjau
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Modal Tinjau Rapor + Tab Hasil Karya Anak */}
      {selectedRapor ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setSelectedRapor(null)}
        >
          <div
            className="w-full max-w-[760px] max-h-[90dvh] bg-white rounded-[20px] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-[24px] py-[18px] border-b border-[#E6E8EE] flex items-center justify-between gap-[12px]">
              <div>
                <h3 className="text-[18px] font-bold text-[#1E2235]">
                  Tinjau Rapor · {getAnak(selectedRapor.anakId).nama}
                </h3>
                <p className="text-[13px] text-[#6B7085]">
                  {getAnak(selectedRapor.anakId).kelas} · Guru mengajar:{" "}
                  {getGuruMengajar(getAnak(selectedRapor.anakId).kelas)} · Semester{" "}
                  {selectedRapor.semester}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRapor(null)}
                className="p-[6px] text-[#646464] hover:text-[#1E2235] cursor-pointer"
              >
                <X className="size-[20px]" />
              </button>
            </div>

            {/* Tab Navigasi di dalam Modal Tinjau Rapor */}
            <div className="px-[24px] pt-[12px] pb-[10px] border-b border-[#E6E8EE] bg-[#F7F8FA]/70 flex items-center gap-[8px]">
              <button
                type="button"
                onClick={() => setReviewTab("narasi")}
                className={`h-[36px] px-[14px] rounded-[10px] text-[13px] font-semibold cursor-pointer transition-colors ${
                  reviewTab === "narasi"
                    ? "bg-[#4E61F6] text-white"
                    : "bg-white border border-[#E6E8EE] text-[#646464] hover:text-[#1E2235]"
                }`}
              >
                Narasi Capaian ({selectedRapor.detailAspek.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewTab("karya")}
                className={`h-[36px] px-[14px] rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-[6px] cursor-pointer transition-colors ${
                  reviewTab === "karya"
                    ? "bg-[#4E61F6] text-white"
                    : "bg-white border border-[#E6E8EE] text-[#646464] hover:text-[#1E2235]"
                }`}
              >
                <ImageIcon className="size-[14px]" />
                <span>
                  Hasil Karya Anak (
                  {isLoadingReviewKarya
                    ? selectedRapor.karyaCount
                    : reviewKaryaList.length}
                  )
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-[24px] flex flex-col gap-[16px]">
              {reviewTab === "narasi" ? (
                <>
                  {selectedRapor.detailAspek.length === 0 ? (
                    <div className="rounded-[12px] border border-dashed border-[#E6E8EE] bg-[#F7F8FA] p-[20px]">
                      <p className="text-[14px] font-semibold text-[#1E2235]">
                        Draf narasi rapor belum disusun oleh Guru Mengajar
                      </p>
                      <p className="text-[13px] text-[#6B7085] mt-[4px]">
                        Guru mengajar perlu mencatat observasi/anekdot di PWA lalu
                        menekan &ldquo;Susun Draf Rapor&rdquo; &amp; &ldquo;Ajukan ke Kepala
                        PAUD&rdquo;. Anda tetap dapat meninjau tab{" "}
                        <strong>Hasil Karya Anak</strong> atau mengirim catatan
                        pengingat/revisi di bawah.
                      </p>
                    </div>
                  ) : (
                    selectedRapor.detailAspek.map((aspek) => (
                      <div
                        key={aspek.aspek}
                        className="rounded-[14px] border border-[#E6E8EE] p-[16px] flex flex-col gap-[6px]"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-[15px] font-semibold text-[#1E2235]">
                            {aspek.aspek}
                          </p>
                          <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                            {aspek.capaian}
                          </span>
                        </div>
                        <p className="text-[14px] leading-[22px] text-[#646464]">
                          {aspek.narasi}
                        </p>
                      </div>
                    ))
                  )}

                  {/* Form Catatan Revisi */}
                  <div className="flex flex-col gap-[8px] pt-[6px]">
                    <label className="text-[14px] font-semibold text-[#1E2235]">
                      Catatan untuk guru mengajar (wajib diisi jika meminta revisi)
                    </label>
                    <textarea
                      rows={3}
                      value={revisiNote}
                      onChange={(e) => {
                        setRevisiNote(e.target.value);
                        if (noteError) setNoteError("");
                      }}
                      placeholder="Contoh: Tambahkan contoh konkret perkembangan anak di aspek Bahasa."
                      className={`w-full rounded-[12px] border-[1.5px] p-[12px] text-[14px] text-[#131927] focus:outline-none ${
                        noteError
                          ? "border-[#EE443F]"
                          : "border-[#E5E7EA] focus:border-[#4E61F6]"
                      }`}
                    />
                    {noteError ? (
                      <p className="text-[13px] text-[#EE443F]">{noteError}</p>
                    ) : null}
                  </div>
                </>
              ) : isLoadingReviewKarya ? (
                <div className="py-[48px] flex flex-col items-center justify-center gap-[10px]">
                  <Loader2 className="size-[26px] text-[#4E61F6] animate-spin" />
                  <p className="text-[13px] text-[#6B7085]">
                    Memuat foto &amp; berkas hasil karya anak dari Supabase...
                  </p>
                </div>
              ) : reviewKaryaList.length === 0 ? (
                <div className="rounded-[14px] border border-dashed border-[#E6E8EE] bg-[#F7F8FA] py-[44px] px-[20px] text-center flex flex-col items-center gap-[8px]">
                  <ImageIcon className="size-[30px] text-[#9EA2AE]" />
                  <p className="text-[15px] font-semibold text-[#1E2235]">
                    Belum ada dokumentasi hasil karya untuk{" "}
                    {getAnak(selectedRapor.anakId).nama}
                  </p>
                  <p className="text-[13px] text-[#6B7085] max-w-[400px]">
                    Foto atau dokumen hasil karya akan muncul otomatis setelah
                    diunggah oleh Guru Mengajar melalui aplikasi Guru.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                  {reviewKaryaList.map((karya) => (
                    <article
                      key={karya.id}
                      className="rounded-[14px] border border-[#E6E8EE] bg-white overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[16/10] bg-[#F1F3F9] flex items-center justify-center overflow-hidden">
                        {karya.fileUrl && !karya.isPdf ? (
                          <button
                            type="button"
                            onClick={() => setZoomKarya(karya)}
                            className="group relative size-full cursor-pointer"
                          >
                            <img
                              src={karya.fileUrl}
                              alt={karya.judulKarya}
                              className="size-full object-cover group-hover:scale-[1.02] transition-transform"
                            />
                            <span className="absolute bottom-[8px] right-[8px] h-[26px] px-[9px] rounded-full bg-black/60 text-white text-[11px] font-semibold inline-flex items-center gap-[4px]">
                              <ZoomIn className="size-[12px]" />
                              Perbesar
                            </span>
                          </button>
                        ) : (
                          <div className="flex flex-col items-center gap-[6px] text-[#4E61F6]">
                            <FileText className="size-[30px]" />
                            <span className="text-[12px] font-semibold">
                              {karya.isPdf ? "Dokumen PDF" : karya.namaFile}
                            </span>
                          </div>
                        )}
                        <span className="absolute top-[8px] left-[8px] h-[22px] px-[8px] rounded-[6px] bg-white/95 text-[#1E2235] text-[11px] font-semibold inline-flex items-center shadow-sm">
                          Sem {karya.semester} · {karya.tahunAjaran}
                        </span>
                      </div>
                      <div className="p-[14px] flex-1 flex flex-col justify-between gap-[10px]">
                        <div>
                          <p className="text-[14px] font-bold text-[#1E2235]">
                            {karya.judulKarya}
                          </p>
                          <p className="text-[11px] font-medium text-[#4E61F6] flex items-center gap-[4px] mt-[2px]">
                            <Calendar className="size-[12px]" />
                            <span>
                              {karya.tanggalLabel} · {karya.judulKegiatan}
                            </span>
                          </p>
                          {karya.keterangan ? (
                            <p className="text-[13px] leading-[19px] text-[#4A4E5A] mt-[6px]">
                              {karya.keterangan}
                            </p>
                          ) : null}
                        </div>

                        {karya.fileUrl ? (
                          <a
                            href={karya.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={karya.namaFile}
                            className="h-[32px] px-[12px] rounded-[8px] border border-[#E6E8EE] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center justify-center gap-[5px]"
                          >
                            <Download className="size-[13px]" />
                            <span>
                              {karya.isPdf ? "Buka PDF" : "Buka / Unduh Foto"}
                            </span>
                          </a>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="px-[24px] py-[16px] border-t border-[#E6E8EE] bg-[#F7F8FA] flex items-center justify-end gap-[12px]">
              <button
                type="button"
                onClick={handleSendRevision}
                className="h-[42px] px-[16px] rounded-[12px] border-[1.5px] border-[#EE443F] text-[14px] font-semibold text-[#EE443F] hover:bg-[#FDECEC] inline-flex items-center gap-[6px] cursor-pointer"
              >
                <MessageSquareWarning className="size-[16px]" />
                <span>Minta Revisi</span>
              </button>
              <button
                type="button"
                disabled={selectedRapor.detailAspek.length === 0}
                onClick={() => setShowApproveConfirm(true)}
                title={
                  selectedRapor.detailAspek.length === 0
                    ? "Guru mengajar belum menyusun draf narasi rapor"
                    : undefined
                }
                className="h-[42px] px-[18px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white hover:bg-[#3D50E0] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-[6px] cursor-pointer"
              >
                <CheckCircle2 className="size-[16px]" />
                <span>Setujui Rapor</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Portofolio Lengkap (QR + Share WA Ortu + Galeri) */}
      {portofolioAnak ? (
        <PortofolioKaryaModal
          anak={{
            id: portofolioAnak.id,
            nama: portofolioAnak.nama,
            nomorInduk: portofolioAnak.nomorInduk,
            kelas: portofolioAnak.kelas,
            tanggalLahir: portofolioAnak.tanggalLahir,
            namaOrangTua: portofolioAnak.namaOrangTua,
            noTeleponOrtu: portofolioAnak.noTeleponOrtu,
          }}
          onClose={() => setPortofolioAnak(null)}
        />
      ) : null}

      {/* Lightbox Zoom Foto di Modal Tinjau */}
      {zoomKarya && zoomKarya.fileUrl ? (
        <div
          className="fixed inset-0 z-[65] bg-black/80 flex items-center justify-center p-[20px]"
          onClick={() => setZoomKarya(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[820px] bg-white rounded-[18px] overflow-hidden flex flex-col"
          >
            <div className="px-[18px] py-[12px] border-b border-[#E6E8EE] flex items-center justify-between">
              <p className="text-[15px] font-bold text-[#1E2235]">
                {zoomKarya.judulKarya}
              </p>
              <button
                type="button"
                onClick={() => setZoomKarya(null)}
                className="p-[6px] text-[#646464] hover:text-[#1E2235] cursor-pointer"
              >
                <X className="size-[18px]" />
              </button>
            </div>
            <div className="bg-[#0E1020] p-[12px] flex items-center justify-center">
              <img
                src={zoomKarya.fileUrl}
                alt={zoomKarya.judulKarya}
                className="max-h-[72dvh] w-auto object-contain rounded-[8px]"
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Konfirmasi Setujui Rapor */}
      {showApproveConfirm && selectedRapor ? (
        <div className="fixed inset-0 z-[60] bg-[rgba(14,16,32,0.5)] flex items-center justify-center p-[24px]">
          <div className="w-full max-w-[420px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]">
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Setujui rapor {getAnak(selectedRapor.anakId).nama}?
            </h3>
            <p className="text-[14px] leading-[20px] text-[#6B7085]">
              Setelah disetujui, rapor akan dikunci dan guru mengajar maupun operator
              dapat langsung mengunduh PDF resminya.
            </p>
            <div className="flex items-center justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowApproveConfirm(false)}
              >
                Batal
              </Button>
              <Button type="button" fullWidth={false} onClick={handleApprove}>
                Ya, Setujui Rapor
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </DesktopShell>
  );
}
