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
  Search,
  X,
  ZoomIn,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { DetailBiodataAnakSheet } from "@/components/desktop/DetailBiodataAnakSheet";
import { PortofolioKaryaModal } from "@/components/desktop/PortofolioKaryaModal";
import {
  paginateItems,
  TablePaginationBar,
  type PageSizeOption,
} from "@/components/desktop/TablePaginationBar";
import { Alert } from "@/components/ui/alert";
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
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  loadAnakList,
  loadRaporList,
  normalizeJenisKelamin,
  saveRaporList,
  type AnakItem,
  type RaporItem,
} from "@/lib/data/guruStore";
import type { AnakCmsItem, KelasCmsItem } from "@/lib/data/cmsStore";
import {
  fetchKelasCmsFromSupabase,
  fetchPortofolioKaryaAnakFromSupabase,
  hydrateGuruDataFromSupabase,
  syncRaporToSupabase,
  type PortofolioKaryaDetailItem,
} from "@/lib/supabase/syncService";
import { loadActiveUserProfile } from "@/lib/auth/sessionProfile";
import { downloadRaporKelasZip } from "@/lib/utils/excelAndZip";
import { getWibDateTimeLabel } from "@/lib/utils/wibDate";

export default function DasborKepalaPage() {
  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [raporList, setRaporList] = useState<RaporItem[]>(() => loadRaporList());
  const [kelasList, setKelasList] = useState<KelasCmsItem[]>([]);
  const [kelasFilter, setKelasFilter] = useState<string>("Semua");
  const [statusFilter, setStatusFilter] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(15);
  const [isZipping, setIsZipping] = useState(false);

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
  // Panel Slide-Over Detail Biodata Anak (14 field seperti di Operator)
  const [detailBiodataAnakId, setDetailBiodataAnakId] = useState<number | null>(
    null
  );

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

  const q = searchQuery.trim().toLowerCase();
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
    if (q) {
      const matchNama = anak.nama.toLowerCase().includes(q);
      const matchNisn = (anak.nomorInduk ?? "").toLowerCase().includes(q);
      if (!matchNama && !matchNisn) return false;
    }
    return true;
  });

  const { paginated: paginatedRapor, safePage } = paginateItems(
    filteredRapor,
    currentPage,
    pageSize
  );

  const handleDownloadKepalaZip = async () => {
    if (filteredRapor.length === 0) return;
    setIsZipping(true);
    try {
      // Mengunduh SELURUH hasil filter (filteredRapor), tidak terpotong halaman pagination aktif
      const allFilteredAnakCms: AnakCmsItem[] = filteredRapor.map((item) => {
        const a = getAnak(item.anakId);
        const mappedStatus: AnakCmsItem["statusRapor"] =
          item.status === "disetujui"
            ? "Disetujui"
            : item.status === "diajukan"
              ? "Diajukan"
              : item.status === "draf" ||
                  item.status === "revisi" ||
                  item.status === "siap_disusun"
                ? "Draf"
                : "Belum";
        return {
          id: a.id,
          nomorInduk: a.nomorInduk ?? "-",
          namaAnak: a.nama,
          namaPanggilan: a.namaPanggilan,
          kelas: a.kelas,
          jenisKelamin: normalizeJenisKelamin(a.jenisKelamin),
          tempatLahir: a.tempatLahir,
          tanggalLahir: a.tanggalLahir ?? "-",
          agama: a.agama,
          anakKe: a.anakKe,
          namaOrangTua: a.namaOrangTua ?? "-",
          noTeleponOrtu: a.noTeleponOrtu ?? "-",
          pekerjaanAyah: a.pekerjaanAyah,
          pekerjaanIbu: a.pekerjaanIbu,
          alamat: a.alamat,
          statusRapor: mappedStatus,
        };
      });

      await downloadRaporKelasZip(
        allFilteredAnakCms,
        raporList,
        kelasFilter === "Semua" ? "Semua_Kelas" : kelasFilter
      );
      setBanner(
        `Arsip ZIP seluruh hasil filter (${filteredRapor.length} siswa) berhasil dibuat dan diunduh.`
      );
    } finally {
      setIsZipping(false);
    }
  };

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
      <div className="flex flex-col gap-6">
        {banner ? (
          <Alert variant="success" className="py-3 px-4">
            <CheckCircle2 className="size-5" />
            <div className="flex items-center justify-between gap-2 col-start-2">
              <p className="text-[14px] font-semibold text-[#131927]">{banner}</p>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-[#646464] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          </Alert>
        ) : null}

        {/* 4 Kartu Statistik Responsif (2x2 di HP, 4 Kolom di Desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              label: "Perlu Ditinjau (Diajukan)",
              value: menungguCount,
              accent: "text-primary",
            },
            {
              label: "Disetujui",
              value: disetujuiCount,
              accent: "text-[#2B8A44]",
            },
            {
              label: "Perlu Revisi",
              value: revisiCount,
              accent: "text-destructive",
            },
            {
              label: "Total Anak Aktif",
              value: anakList.length,
              accent: "text-[#1E2235]",
            },
          ].map((stat) => (
            <Card key={stat.label} className="rounded-[16px] p-3.5 sm:p-5 gap-1">
              <p className="text-[12px] sm:text-[13px] font-medium text-muted-foreground leading-snug">
                {stat.label}
              </p>
              <p className={`text-[22px] sm:text-[28px] font-bold leading-tight ${stat.accent}`}>
                {stat.value}
              </p>
            </Card>
          ))}
        </div>

        {/* Tabel Tinjauan Rapor berbasis Card & Table shadcn/ui */}
        <Card className="rounded-[16px] p-0 gap-0 overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-border flex flex-col gap-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] sm:text-[16px] font-semibold text-[#1E2235]">
                  Daftar Rapor Naratif &amp; Karya ·{" "}
                  {kelasFilter === "Semua" ? "Semua Kelas" : kelasFilter}
                </h2>
                <p className="text-[12.5px] sm:text-[13px] text-muted-foreground">
                  {kelasFilter === "Semua"
                    ? "Menampilkan seluruh siswa terdaftar lintas kelas."
                    : `Guru mengajar: ${getGuruMengajar(kelasFilter)}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadKepalaZip}
                  disabled={isZipping || filteredRapor.length === 0}
                  className="border-primary text-primary hover:bg-secondary/60"
                >
                  <Download className="size-3.5" />
                  <span>
                    {isZipping
                      ? "Menyiapkan ZIP..."
                      : `Unduh ZIP (${filteredRapor.length})`}
                  </span>
                </Button>

                <Button asChild size="sm">
                  <Link href="/kepala/tanda-tangan">Tanda Tangani Massal</Link>
                </Button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="w-full sm:max-w-[320px]">
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari nama anak atau NISN..."
                  leftIcon={<Search className="size-4" />}
                  className="h-9 text-[13px]"
                />
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                <div className="col-span-1 sm:w-[160px]">
                  <NativeSelect
                    value={kelasFilter}
                    onChange={(e) => {
                      setKelasFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-9 text-[13px]"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {kelasNames.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div className="col-span-1 sm:w-[185px]">
                  <NativeSelect
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-9 text-[13px]"
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="diajukan">Menunggu Tinjauan</option>
                    <option value="revisi">Perlu Revisi</option>
                    <option value="disetujui">Disetujui</option>
                    <option value="belum">Belum Diajukan</option>
                  </NativeSelect>
                </div>
              </div>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama Anak</TableHead>
                <TableHead>Sumber Catatan Guru</TableHead>
                <TableHead>Status Alur</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRapor.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-12 px-6 text-center text-muted-foreground"
                  >
                    Tidak ada data rapor untuk filter yang dipilih.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedRapor.map((item) => {
                  const anak = getAnak(item.anakId);
                  const badge = getStatusBadge(item.status);
                  return (
                    <TableRow key={item.anakId}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-[34px] shrink-0">
                            <AvatarFallback className="bg-primary text-primary-foreground text-[12px] font-semibold">
                              {anak.inisial}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <button
                              type="button"
                              onClick={() => setDetailBiodataAnakId(anak.id)}
                              className="text-left font-semibold text-[#1E2235] hover:text-primary hover:underline cursor-pointer"
                            >
                              {anak.nama}
                            </button>
                            <p className="text-[12px] text-muted-foreground">
                              {anak.nomorInduk ? `NISN ${anak.nomorInduk} · ` : ""}
                              {anak.kelas}
                              {anak.jenisKelamin
                                ? ` · ${normalizeJenisKelamin(anak.jenisKelamin)}`
                                : ""}{" "}
                              · Guru: {getGuruMengajar(anak.kelas)}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-[#646464]">
                        <span>
                          {item.observasiCount} observasi · {item.anekdotCount}{" "}
                          anekdot ·{" "}
                        </span>
                        <button
                          type="button"
                          onClick={() => openReviewModal(item, "karya")}
                          className="font-semibold text-primary hover:underline cursor-pointer"
                        >
                          {item.karyaCount} karya
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`rounded-[8px] border-0 ${badge.cls}`}
                        >
                          {badge.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5 sm:gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setDetailBiodataAnakId(anak.id)}
                            title={`Lihat biodata lengkap ${anak.nama}`}
                          >
                            <Eye className="size-3.5" />
                            <span>Detail</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setPortofolioAnak(anak)}
                          >
                            <ImageIcon className="size-3.5" />
                            <span>Karya ({item.karyaCount})</span>
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/rapor/${anak.id}/pdf?from=kepala`}>
                              <FileText className="size-3.5" />
                              <span>PDF</span>
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openReviewModal(item, "narasi")}
                          >
                            Tinjau
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          <TablePaginationBar
            totalItems={filteredRapor.length}
            currentPage={safePage}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="siswa"
          />
        </Card>
      </div>

      {/* Modal Tinjau Rapor + Tab Hasil Karya Anak berbasis Dialog shadcn/ui */}
      <Dialog
        open={Boolean(selectedRapor)}
        onOpenChange={(nextOpen) => !nextOpen && setSelectedRapor(null)}
      >
        <DialogContent className="sm:max-w-[760px] p-0 gap-0 overflow-hidden">
          {selectedRapor ? (
            <>
              <DialogHeader className="px-4 sm:px-6 py-4 border-b border-border">
                <DialogTitle className="pr-6">
                  Tinjau Rapor · {getAnak(selectedRapor.anakId).nama}
                </DialogTitle>
                <DialogDescription>
                  {getAnak(selectedRapor.anakId).kelas} · Guru mengajar:{" "}
                  {getGuruMengajar(getAnak(selectedRapor.anakId).kelas)} · Semester{" "}
                  {selectedRapor.semester}
                </DialogDescription>
              </DialogHeader>

              {/* Tab Navigasi di dalam Modal Tinjau Rapor */}
              <div className="px-4 sm:px-6 pt-3 pb-2.5 border-b border-border bg-background/70 flex items-center gap-2 overflow-x-auto">
                <Button
                  type="button"
                  size="sm"
                  variant={reviewTab === "narasi" ? "default" : "outline"}
                  onClick={() => setReviewTab("narasi")}
                  className="shrink-0"
                >
                  Narasi Capaian ({selectedRapor.detailAspek.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={reviewTab === "karya" ? "default" : "outline"}
                  onClick={() => setReviewTab("karya")}
                  className="shrink-0"
                >
                  <ImageIcon className="size-3.5" />
                  <span>
                    Hasil Karya Anak (
                    {isLoadingReviewKarya
                      ? selectedRapor.karyaCount
                      : reviewKaryaList.length}
                    )
                  </span>
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4 max-h-[60dvh]">
                {reviewTab === "narasi" ? (
                  <>
                    {selectedRapor.detailAspek.length === 0 ? (
                      <Card className="rounded-[12px] border-dashed bg-background p-5 shadow-none gap-1">
                        <p className="text-[14px] font-semibold text-[#1E2235]">
                          Draf narasi rapor belum disusun oleh Guru Mengajar
                        </p>
                        <p className="text-[13px] text-muted-foreground">
                          Guru mengajar perlu mencatat observasi/anekdot di PWA lalu
                          menekan &ldquo;Susun Draf Rapor&rdquo; &amp; &ldquo;Ajukan ke Kepala
                          PAUD&rdquo;. Anda tetap dapat meninjau tab{" "}
                          <strong>Hasil Karya Anak</strong> atau mengirim catatan
                          pengingat/revisi di bawah.
                        </p>
                      </Card>
                    ) : (
                      selectedRapor.detailAspek.map((aspek) => (
                        <Card
                          key={aspek.aspek}
                          className="rounded-[14px] p-4 gap-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <p className="text-[15px] font-semibold text-[#1E2235]">
                              {aspek.aspek}
                            </p>
                            <Badge variant="secondary" className="rounded-[8px]">
                              {aspek.capaian}
                            </Badge>
                          </div>
                          <p className="text-[14px] leading-[22px] text-[#646464]">
                            {aspek.narasi}
                          </p>
                        </Card>
                      ))
                    )}

                    {/* Form Catatan Revisi */}
                    <div className="flex flex-col gap-2 pt-1.5">
                      <label className="text-[14px] font-semibold text-[#1E2235]">
                        Catatan untuk guru mengajar (wajib diisi jika meminta revisi)
                      </label>
                      <Textarea
                        rows={3}
                        aria-invalid={Boolean(noteError)}
                        value={revisiNote}
                        onChange={(e) => {
                          setRevisiNote(e.target.value);
                          if (noteError) setNoteError("");
                        }}
                        placeholder="Contoh: Tambahkan contoh konkret perkembangan anak di aspek Bahasa."
                      />
                      {noteError ? (
                        <p className="text-[13px] text-destructive">{noteError}</p>
                      ) : null}
                    </div>
                  </>
                ) : isLoadingReviewKarya ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2.5">
                    <Loader2 className="size-6.5 text-primary animate-spin" />
                    <p className="text-[13px] text-muted-foreground">
                      Memuat foto &amp; berkas hasil karya anak dari Supabase...
                    </p>
                  </div>
                ) : reviewKaryaList.length === 0 ? (
                  <Card className="rounded-[14px] border-dashed bg-background py-11 px-5 text-center items-center gap-2 shadow-none">
                    <ImageIcon className="size-7.5 text-[#9EA2AE]" />
                    <p className="text-[15px] font-semibold text-[#1E2235]">
                      Belum ada dokumentasi hasil karya untuk{" "}
                      {getAnak(selectedRapor.anakId).nama}
                    </p>
                    <p className="text-[13px] text-muted-foreground max-w-[400px]">
                      Foto atau dokumen hasil karya akan muncul otomatis setelah
                      diunggah oleh Guru Mengajar melalui aplikasi Guru.
                    </p>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {reviewKaryaList.map((karya) => (
                      <Card
                        key={karya.id}
                        className="rounded-[14px] p-0 gap-0 overflow-hidden"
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
                              <span className="absolute bottom-2 right-2 h-[26px] px-2.5 rounded-full bg-black/60 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                                <ZoomIn className="size-3" />
                                Perbesar
                              </span>
                            </button>
                          ) : (
                            <div className="flex flex-col items-center gap-1.5 text-primary">
                              <FileText className="size-7.5" />
                              <span className="text-[12px] font-semibold">
                                {karya.isPdf ? "Dokumen PDF" : karya.namaFile}
                              </span>
                            </div>
                          )}
                          <Badge
                            variant="outline"
                            className="absolute top-2 left-2 rounded-[6px] bg-white/95 border-0 shadow-xs"
                          >
                            Sem {karya.semester} · {karya.tahunAjaran}
                          </Badge>
                        </div>
                        <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                          <div>
                            <p className="text-[14px] font-bold text-[#1E2235]">
                              {karya.judulKarya}
                            </p>
                            <p className="text-[11px] font-medium text-primary flex items-center gap-1 mt-0.5">
                              <Calendar className="size-3" />
                              <span>
                                {karya.tanggalLabel} · {karya.judulKegiatan}
                              </span>
                            </p>
                            {karya.keterangan ? (
                              <p className="text-[13px] leading-[19px] text-[#4A4E5A] mt-1.5">
                                {karya.keterangan}
                              </p>
                            ) : null}
                          </div>

                          {karya.fileUrl ? (
                            <Button asChild variant="outline" size="sm" fullWidth>
                              <a
                                href={karya.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={karya.namaFile}
                              >
                                <Download className="size-3" />
                                <span>
                                  {karya.isPdf ? "Buka PDF" : "Buka / Unduh Foto"}
                                </span>
                              </a>
                            </Button>
                          ) : null}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-border bg-background flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={handleSendRevision}
                  className="w-full sm:w-auto border-destructive text-destructive hover:bg-[#FDECEC]"
                >
                  <MessageSquareWarning className="size-4" />
                  <span>Minta Revisi</span>
                </Button>
                <Button
                  type="button"
                  size="default"
                  disabled={selectedRapor.detailAspek.length === 0}
                  onClick={() => setShowApproveConfirm(true)}
                  className="w-full sm:w-auto"
                  title={
                    selectedRapor.detailAspek.length === 0
                      ? "Guru mengajar belum menyusun draf narasi rapor"
                      : undefined
                  }
                >
                  <CheckCircle2 className="size-4" />
                  <span>Setujui Rapor</span>
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Modal Portofolio Lengkap (QR + Share WA Ortu + Galeri) */}
      {/* Panel Slide-Over Detail Biodata Lengkap Anak (Kepala PAUD) */}
      <DetailBiodataAnakSheet
        role="kepala"
        anak={
          detailBiodataAnakId !== null
            ? (() => {
                const target = getAnak(detailBiodataAnakId);
                return {
                  id: target.id,
                  namaLengkap: target.nama,
                  namaPanggilan: target.namaPanggilan,
                  nisn: target.nomorInduk,
                  kelas: target.kelas,
                  jenisKelamin: target.jenisKelamin,
                  tempatLahir: target.tempatLahir,
                  tanggalLahir: target.tanggalLahir,
                  agama: target.agama,
                  anakKe: target.anakKe,
                  namaOrangTua: target.namaOrangTua,
                  noTeleponOrtu: target.noTeleponOrtu,
                  pekerjaanAyah: target.pekerjaanAyah,
                  pekerjaanIbu: target.pekerjaanIbu,
                  alamat: target.alamat,
                  guruMengajar: getGuruMengajar(target.kelas),
                };
              })()
            : null
        }
        onClose={() => setDetailBiodataAnakId(null)}
        onReviewRapor={() => {
          if (detailBiodataAnakId === null) return;
          const targetId = detailBiodataAnakId;
          setDetailBiodataAnakId(null);
          const matchedRapor = raporList.find((r) => r.anakId === targetId);
          if (matchedRapor) {
            openReviewModal(matchedRapor, "narasi");
          }
        }}
      />

      {/* Modal Portofolio Hasil Karya Anak (dengan QR & WA) */}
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

      {/* Lightbox Zoom Foto di Modal Tinjau berbasis Dialog shadcn/ui */}
      <Dialog
        open={Boolean(zoomKarya && zoomKarya.fileUrl)}
        onOpenChange={(nextOpen) => !nextOpen && setZoomKarya(null)}
      >
        <DialogContent className="sm:max-w-[820px] p-0 gap-0 overflow-hidden">
          {zoomKarya && zoomKarya.fileUrl ? (
            <>
              <DialogHeader className="px-5 py-3 border-b border-border">
                <DialogTitle className="text-[15px]">
                  {zoomKarya.judulKarya}
                </DialogTitle>
              </DialogHeader>
              <div className="bg-[#0E1020] p-3 flex items-center justify-center">
                <img
                  src={zoomKarya.fileUrl}
                  alt={zoomKarya.judulKarya}
                  className="max-h-[72dvh] w-auto object-contain rounded-[8px]"
                />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Setujui Rapor berbasis shadcn/ui */}
      <Dialog open={showApproveConfirm} onOpenChange={setShowApproveConfirm}>
        <DialogContent className="sm:max-w-[420px]">
          {selectedRapor ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  Setujui rapor {getAnak(selectedRapor.anakId).nama}?
                </DialogTitle>
                <DialogDescription>
                  Setelah disetujui, rapor akan dikunci dan guru mengajar maupun operator
                  dapat langsung mengunduh PDF resminya.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => setShowApproveConfirm(false)}
                >
                  Batal
                </Button>
                <Button type="button" size="default" onClick={handleApprove}>
                  Ya, Setujui Rapor
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </DesktopShell>
  );
}
