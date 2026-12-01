"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { PortofolioKaryaModal } from "@/components/desktop/PortofolioKaryaModal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type {
  AnakCmsItem,
  KelasCmsItem,
  PeriodeCmsItem,
  SemesterHistoryRow,
} from "@/lib/data/cmsStore";
import {
  loadRaporList,
  normalizeJenisKelamin,
  type JenisKelaminLabel,
} from "@/lib/data/guruStore";
import {
  bulkCreateAnakInSupabase,
  createAnakInSupabase,
  createPastPeriodeArchiveInSupabase,
  deleteAnakInSupabase,
  deleteHistoricalRaporInSupabase,
  fetchAnakCmsFromSupabase,
  fetchKaryaCountsByAnakFromSupabase,
  fetchKelasCmsFromSupabase,
  fetchSemesterHistoryFromSupabase,
  hydrateGuruDataFromSupabase,
  updateAnakInSupabase,
  updateHistoricalRaporInSupabase,
} from "@/lib/supabase/syncService";
import {
  downloadAnakExcelTemplate,
  downloadRaporKelasZip,
  downloadRiwayatSemesterExcel,
  downloadRiwayatSemesterZip,
  parseAnakSpreadsheet,
  type AnakImportRow,
} from "@/lib/utils/excelAndZip";
import { formatIsoDateToId, getWibIsoDate } from "@/lib/utils/wibDate";

export default function OperatorDataAnakPage() {
  const importFileRef = useRef<HTMLInputElement | null>(null);

  // Mode tampilan terpisah agar tidak tercampur dalam 1 daftar raksasa
  const [viewMode, setViewMode] = useState<"aktif" | "riwayat">("aktif");

  // State Semester Aktif
  const [anakList, setAnakList] = useState<AnakCmsItem[]>([]);
  const [kelasOptions, setKelasOptions] = useState<string[]>([
    "Kelas A",
    "Kelas B",
    "Kelas C",
  ]);
  const [selectedKelasFilter, setSelectedKelasFilter] = useState<string>("Semua");
  const [search, setSearch] = useState("");
  const [dbError, setDbError] = useState<string | null>(null);

  // State Riwayat Semester Terdahulu
  const [activePeriodeInfo, setActivePeriodeInfo] =
    useState<PeriodeCmsItem | null>(null);
  const [pastPeriods, setPastPeriods] = useState<PeriodeCmsItem[]>([]);
  const [selectedPastPeriodeId, setSelectedPastPeriodeId] = useState<
    number | null
  >(null);
  const [historyRows, setHistoryRows] = useState<SemesterHistoryRow[]>([]);
  const [historyKelasFilter, setHistoryKelasFilter] = useState<string>("Semua");
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>("Semua");
  const [historySearch, setHistorySearch] = useState("");
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Modal Detail & Edit Riwayat Semester Terdahulu
  const [detailHistoryRow, setDetailHistoryRow] =
    useState<SemesterHistoryRow | null>(null);
  const [editingHistoryRow, setEditingHistoryRow] =
    useState<SemesterHistoryRow | null>(null);
  const [histStatusDraft, setHistStatusDraft] = useState<
    "draf" | "diajukan" | "disetujui"
  >("disetujui");
  const [histCatatanDraft, setHistCatatanDraft] = useState("");
  const [isSavingHistEdit, setIsSavingHistEdit] = useState(false);
  const [deleteHistoryTarget, setDeleteHistoryTarget] =
    useState<SemesterHistoryRow | null>(null);

  // Modal Arsipkan / Tambah Periode Riwayat Terdahulu
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveTahun, setArchiveTahun] = useState("2025/2026");
  const [archiveSemester, setArchiveSemester] = useState<"1" | "2">("2");
  const [archiveMulai, setArchiveMulai] = useState("2026-01-05");
  const [archiveSelesai, setArchiveSelesai] = useState("2026-06-20");
  const [archiveCopyStudents, setArchiveCopyStudents] = useState(true);
  const [archiveError, setArchiveError] = useState("");
  const [isCreatingArchive, setIsCreatingArchive] = useState(false);

  // Modal Tambah / Edit Anak (Semester Aktif)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingAnak, setEditingAnak] = useState<AnakCmsItem | null>(null);
  const [nomorInduk, setNomorInduk] = useState("");
  const [namaAnak, setNamaAnak] = useState("");
  const [kelas, setKelas] = useState("Kelas A");
  const [jenisKelamin, setJenisKelamin] =
    useState<JenisKelaminLabel>("Laki-Laki");
  const [tanggalLahir, setTanggalLahir] = useState("2021-06-15");
  const [maxBirthDate, setMaxBirthDate] = useState("2026-12-31");
  const [namaOrangTua, setNamaOrangTua] = useState("");
  const [noTeleponOrtu, setNoTeleponOrtu] = useState("");
  const [alamat, setAlamat] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Modal Impor Excel
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importPreviewRows, setImportPreviewRows] = useState<
    (AnakImportRow & { duplicateReason?: string })[]
  >([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Modal Hapus & ZIP / Excel / Portofolio Karya
  const [deleteTarget, setDeleteTarget] = useState<AnakCmsItem | null>(null);
  const [karyaCounts, setKaryaCounts] = useState<Record<number, number>>({});
  const [portofolioTarget, setPortofolioTarget] = useState<{
    anak: {
      id: number;
      nama: string;
      nomorInduk?: string;
      kelas: string;
      tanggalLahir?: string;
      namaOrangTua?: string;
      noTeleponOrtu?: string;
    };
    defaultSemester: "Semua" | "1" | "2";
  } | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const reloadData = async () => {
    const [anakRes, kelasRes, histRes, kryCounts] = await Promise.all([
      fetchAnakCmsFromSupabase(),
      fetchKelasCmsFromSupabase(),
      fetchSemesterHistoryFromSupabase(selectedPastPeriodeId ?? undefined),
      fetchKaryaCountsByAnakFromSupabase(),
      hydrateGuruDataFromSupabase(),
    ]);
    setKaryaCounts(kryCounts);
    if (anakRes.errorMessage) {
      setDbError(anakRes.errorMessage);
    } else {
      setDbError(null);
      setAnakList(anakRes.rows);
    }
    if (kelasRes.length > 0) {
      setKelasOptions(kelasRes.map((k: KelasCmsItem) => k.namaKelas));
    }
    setActivePeriodeInfo(histRes.activePeriode);
    setPastPeriods(histRes.pastPeriods);
    setSelectedPastPeriodeId(histRes.resolvedPeriodeId);
    setHistoryRows(histRes.rows);
  };

  const reloadHistoryForPeriode = async (periodeId: number) => {
    setIsLoadingHistory(true);
    try {
      const histRes = await fetchSemesterHistoryFromSupabase(periodeId);
      setActivePeriodeInfo(histRes.activePeriode);
      setPastPeriods(histRes.pastPeriods);
      setSelectedPastPeriodeId(histRes.resolvedPeriodeId);
      setHistoryRows(histRes.rows);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      setMaxBirthDate(getWibIsoDate(new Date()));
      reloadData().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const openAddModal = () => {
    setEditingAnak(null);
    setNomorInduk("");
    setNamaAnak("");
    setKelas(kelasOptions[0] ?? "Kelas A");
    setJenisKelamin("Laki-Laki");
    setTanggalLahir("2021-06-15");
    setNamaOrangTua("");
    setNoTeleponOrtu("");
    setAlamat("");
    setFormError("");
    setShowFormModal(true);
  };

  const openEditModal = (anak: AnakCmsItem) => {
    setEditingAnak(anak);
    setNomorInduk(anak.nomorInduk);
    setNamaAnak(anak.namaAnak);
    setKelas(anak.kelas);
    setJenisKelamin(normalizeJenisKelamin(anak.jenisKelamin));
    setTanggalLahir(anak.tanggalLahir);
    setNamaOrangTua(anak.namaOrangTua);
    setNoTeleponOrtu(anak.noTeleponOrtu === "-" ? "" : anak.noTeleponOrtu);
    setAlamat(anak.alamat ?? "");
    setFormError("");
    setShowFormModal(true);
  };

  const q = search.trim().toLowerCase();
  const filtered = anakList.filter((a) => {
    if (selectedKelasFilter !== "Semua" && a.kelas !== selectedKelasFilter) {
      return false;
    }
    return q
      ? a.namaAnak.toLowerCase().includes(q) ||
          a.nomorInduk.toLowerCase().includes(q)
      : true;
  });

  // Filter khusus Riwayat Semester Terdahulu
  const selectedPastPeriode =
    pastPeriods.find((p) => p.id === selectedPastPeriodeId) ?? null;
  const hq = historySearch.trim().toLowerCase();
  const filteredHistory = historyRows.filter((row) => {
    if (historyKelasFilter !== "Semua" && row.kelas !== historyKelasFilter) {
      return false;
    }
    if (
      historyStatusFilter !== "Semua" &&
      row.statusRapor !== historyStatusFilter
    ) {
      return false;
    }
    return hq
      ? row.namaAnak.toLowerCase().includes(hq) ||
          row.nomorInduk.toLowerCase().includes(hq)
      : true;
  });

  const handleSubmitAnak = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (
      !nomorInduk.trim() ||
      !namaAnak.trim() ||
      !namaOrangTua.trim() ||
      !tanggalLahir
    ) {
      setFormError(
        "Nomor induk, nama anak, tanggal lahir, dan nama orang tua wajib diisi."
      );
      return;
    }

    const cleanInduk = nomorInduk.trim().toLowerCase();
    const cleanNama = namaAnak.trim().toLowerCase();

    const duplicateInduk = anakList.find(
      (a) =>
        a.nomorInduk.trim().toLowerCase() === cleanInduk &&
        (!editingAnak || a.id !== editingAnak.id)
    );
    if (duplicateInduk) {
      setFormError(
        `Nomor induk "${nomorInduk.trim()}" sudah terdaftar atas nama ${duplicateInduk.namaAnak}.`
      );
      return;
    }

    const duplicateNamaDob = anakList.find(
      (a) =>
        a.namaAnak.trim().toLowerCase() === cleanNama &&
        a.tanggalLahir === tanggalLahir &&
        (!editingAnak || a.id !== editingAnak.id)
    );
    if (duplicateNamaDob) {
      setFormError(
        `Anak "${namaAnak.trim()}" dengan tanggal lahir ${tanggalLahir} sudah terdaftar (No. Induk: ${duplicateNamaDob.nomorInduk}).`
      );
      return;
    }

    setIsSaving(true);
    try {
      if (editingAnak) {
        const res = await updateAnakInSupabase(editingAnak.id, {
          nomorInduk: nomorInduk.trim(),
          namaAnak: namaAnak.trim(),
          kelas,
          jenisKelamin,
          tanggalLahir,
          namaOrangTua: namaOrangTua.trim(),
          noTeleponOrtu: noTeleponOrtu.trim() || "-",
          alamat: alamat.trim(),
        });
        if (!res.synced) {
          setFormError(
            res.errorMessage ?? "Gagal memperbarui data anak di Supabase."
          );
          return;
        }
        await reloadData();
        setShowFormModal(false);
        setBanner(`Data anak "${namaAnak.trim()}" berhasil diperbarui di database.`);
      } else {
        const res = await createAnakInSupabase({
          nomorInduk: nomorInduk.trim(),
          namaAnak: namaAnak.trim(),
          kelas,
          jenisKelamin,
          tanggalLahir,
          namaOrangTua: namaOrangTua.trim(),
          noTeleponOrtu: noTeleponOrtu.trim() || "-",
          alamat: alamat.trim(),
        });
        if (!res.synced) {
          setFormError(
            res.errorMessage ?? "Gagal menyimpan data anak ke Supabase."
          );
          return;
        }
        await reloadData();
        setShowFormModal(false);
        setBanner(
          `Data anak "${namaAnak.trim()}" berhasil disimpan ke database Supabase.`
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const targetName = deleteTarget.namaAnak;
    const synced = await deleteAnakInSupabase(deleteTarget.id);
    if (synced) {
      await reloadData();
      setBanner(`Data anak "${targetName}" berhasil dihapus dari database.`);
    } else {
      setDbError("Gagal menghapus data anak di Supabase. Periksa izin tabel.");
    }
    setDeleteTarget(null);
  };

  const handlePickImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportFileName(file.name);

    try {
      const rows = await parseAnakSpreadsheet(file);
      if (rows.length === 0) {
        setImportPreviewRows([]);
        setImportError(
          "Tidak ada baris data yang terbaca. Pastikan mengisi mulai baris ke-2 sesuai template."
        );
        return;
      }
      const existingIndukSet = new Set(
        anakList.map((a) => a.nomorInduk.trim().toLowerCase())
      );
      const existingNamaDobSet = new Set(
        anakList.map(
          (a) => `${a.namaAnak.trim().toLowerCase()}::${a.tanggalLahir}`
        )
      );
      const seenIndukInFile = new Set<string>();
      const seenNamaDobInFile = new Set<string>();

      const annotated = rows.map((r) => {
        const indukKey = r.nomorInduk.trim().toLowerCase();
        const namaDobKey = `${r.namaAnak.trim().toLowerCase()}::${r.tanggalLahir}`;
        let duplicateReason: string | undefined;

        if (existingIndukSet.has(indukKey)) {
          duplicateReason = "No. Induk sudah terdaftar";
        } else if (existingNamaDobSet.has(namaDobKey)) {
          duplicateReason = "Nama & Tgl Lahir sudah ada";
        } else if (seenIndukInFile.has(indukKey)) {
          duplicateReason = "No. Induk ganda di file Excel";
        } else if (seenNamaDobInFile.has(namaDobKey)) {
          duplicateReason = "Nama & Tgl Lahir ganda di Excel";
        }

        seenIndukInFile.add(indukKey);
        seenNamaDobInFile.add(namaDobKey);
        return { ...r, duplicateReason };
      });

      setImportPreviewRows(annotated);
    } catch (err) {
      setImportPreviewRows([]);
      setImportError(
        err instanceof Error ? err.message : "Gagal membaca file Excel/CSV."
      );
    } finally {
      e.target.value = "";
    }
  };

  const validImportRows = importPreviewRows.filter((r) => !r.duplicateReason);
  const duplicateImportCount = importPreviewRows.length - validImportRows.length;

  const handleProcessImport = async () => {
    if (importPreviewRows.length === 0) {
      setImportError("Pilih file Excel (.xlsx) atau CSV terlebih dahulu.");
      return;
    }
    if (validImportRows.length === 0) {
      setImportError(
        "Semua baris di file Excel ini terdeteksi duplikat (sudah terdaftar di database)."
      );
      return;
    }

    setIsImporting(true);
    setImportError(null);
    try {
      const res = await bulkCreateAnakInSupabase(validImportRows);
      if (res.insertedCount === 0 && res.errorMessage) {
        setImportError(res.errorMessage);
        return;
      }
      const totalSkipped = duplicateImportCount + res.skippedCount;
      await reloadData();
      setShowImportModal(false);
      setImportFileName(null);
      setImportPreviewRows([]);
      setBanner(
        `Impor Excel selesai: ${res.insertedCount} data anak baru disimpan${
          totalSkipped > 0
            ? ` · ${totalSkipped} data duplikat otomatis ditolak`
            : ""
        }.`
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadZip = async () => {
    if (filtered.length === 0) {
      setDbError("Belum ada data anak untuk diunduh ke dalam arsip ZIP.");
      return;
    }
    setIsZipping(true);
    try {
      await hydrateGuruDataFromSupabase();
      const raporList = loadRaporList();
      await downloadRaporKelasZip(
        filtered,
        raporList,
        selectedKelasFilter === "Semua" ? "Semua_Kelas" : selectedKelasFilter
      );
      setBanner(
        `Arsip ZIP (${filtered.length} anak) berhasil dibuat dan diunduh ke perangkat Anda.`
      );
    } finally {
      setIsZipping(false);
    }
  };

  // Aksi Ekspor Excel & ZIP Riwayat Semester Terdahulu
  const handleDownloadHistoryExcel = async () => {
    setDbError(null);
    if (filteredHistory.length === 0) {
      setDbError(
        "Belum ada rekaman siswa pada filter periode terdahulu ini untuk diekspor ke Excel."
      );
      return;
    }
    setIsExportingExcel(true);
    try {
      const label = selectedPastPeriode
        ? `Sem_${selectedPastPeriode.semester}_${selectedPastPeriode.tahunAjaran}`
        : "Semester_Terdahulu";
      await downloadRiwayatSemesterExcel(filteredHistory, label);
      setBanner(
        `File Excel riwayat (${filteredHistory.length} data siswa) berhasil diunduh.`
      );
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleDownloadHistoryZip = async () => {
    setDbError(null);
    if (filteredHistory.length === 0) {
      setDbError(
        "Belum ada dokumen arsip rapor pada filter periode ini untuk diunduh."
      );
      return;
    }
    setIsZipping(true);
    try {
      const label = selectedPastPeriode
        ? `Sem_${selectedPastPeriode.semester}_${selectedPastPeriode.tahunAjaran}`
        : "Semester_Terdahulu";
      await downloadRiwayatSemesterZip(filteredHistory, label);
      setBanner(
        `Arsip ZIP riwayat rapor (${filteredHistory.length} siswa) berhasil diunduh.`
      );
    } finally {
      setIsZipping(false);
    }
  };

  const handleCreateArchivePeriode = async (e: React.FormEvent) => {
    e.preventDefault();
    setArchiveError("");
    setIsCreatingArchive(true);
    try {
      const res = await createPastPeriodeArchiveInSupabase({
        tahunAjaran: archiveTahun,
        semester: archiveSemester,
        tanggalMulai: archiveMulai,
        tanggalSelesai: archiveSelesai,
        copyActiveStudentsAsArchive: archiveCopyStudents,
      });
      if (!res.synced || !res.idPeriode) {
        setArchiveError(res.errorMessage ?? "Gagal menyimpan arsip semester.");
        return;
      }
      setShowArchiveModal(false);
      await reloadHistoryForPeriode(res.idPeriode);
      setBanner(
        `Arsip Semester ${archiveSemester} (${archiveTahun.trim()}) berhasil disimpan ke database.`
      );
    } finally {
      setIsCreatingArchive(false);
    }
  };

  const openEditHistoryModal = (row: SemesterHistoryRow) => {
    setEditingHistoryRow(row);
    setHistStatusDraft(
      row.statusRapor === "Disetujui"
        ? "disetujui"
        : row.statusRapor === "Diajukan"
          ? "diajukan"
          : "draf"
    );
    setHistCatatanDraft(row.catatanKepala);
  };

  const handleSaveHistoryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHistoryRow) return;
    setIsSavingHistEdit(true);
    try {
      const res = await updateHistoricalRaporInSupabase({
        idAnak: editingHistoryRow.idAnak,
        idPeriode: editingHistoryRow.idPeriode,
        status: histStatusDraft,
        catatanKepala: histCatatanDraft,
      });
      if (!res.synced) {
        setDbError(res.errorMessage ?? "Gagal memperbarui arsip rapor.");
        return;
      }
      const pid = editingHistoryRow.idPeriode;
      const childName = editingHistoryRow.namaAnak;
      setEditingHistoryRow(null);
      await reloadHistoryForPeriode(pid);
      setBanner(`Rekam jejak arsip "${childName}" berhasil diperbarui.`);
    } finally {
      setIsSavingHistEdit(false);
    }
  };

  const handleConfirmDeleteHistory = async () => {
    if (!deleteHistoryTarget) return;
    const pid = deleteHistoryTarget.idPeriode;
    const childName = deleteHistoryTarget.namaAnak;
    const ok = await deleteHistoricalRaporInSupabase(
      deleteHistoryTarget.idAnak,
      pid
    );
    setDeleteHistoryTarget(null);
    if (ok) {
      await reloadHistoryForPeriode(pid);
      setBanner(`Data arsip rapor "${childName}" pada periode ini berhasil dihapus.`);
    } else {
      setDbError("Gagal menghapus data arsip rapor di database.");
    }
  };

  const totalHistDisetujui = filteredHistory.filter(
    (r) => r.statusRapor === "Disetujui"
  ).length;
  const totalHistKegiatan = filteredHistory.reduce(
    (acc, r) => acc + r.kegiatanCount,
    0
  );
  const totalHistObservasi = filteredHistory.reduce(
    (acc, r) => acc + r.observasiCount,
    0
  );

  return (
    <DesktopShell
      role="operator"
      title="Data Anak & Rapor"
      subtitle="Kelola biodata siswa aktif, impor template Excel, serta telusuri arsip riwayat semester sebelumnya."
      actions={
        viewMode === "aktif" ? (
          <div className="flex items-center gap-[8px]">
            <button
              type="button"
              onClick={() => {
                setImportError(null);
                setImportFileName(null);
                setImportPreviewRows([]);
                setShowImportModal(true);
              }}
              className="h-[38px] px-[12px] rounded-[10px] border border-[#E6E8EE] bg-white text-[13px] font-semibold text-[#1E2235] hover:bg-[#F7F8FA] inline-flex items-center gap-[6px] cursor-pointer"
            >
              <FileSpreadsheet className="size-[15px] text-[#2B8A44]" />
              <span>Impor Excel</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isZipping}
              className="h-[38px] px-[12px] rounded-[10px] border border-[#4E61F6] bg-white text-[13px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[6px] cursor-pointer disabled:opacity-50"
            >
              <Download className="size-[15px]" />
              <span>
                {isZipping
                  ? "Menyiapkan ZIP..."
                  : `Unduh ZIP ${selectedKelasFilter === "Semua" ? "Rapor" : selectedKelasFilter}`}
              </span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
            >
              <Plus className="size-[16px]" />
              <span>Tambah Anak</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-[8px]">
            <button
              type="button"
              onClick={() => {
                setArchiveError("");
                setShowArchiveModal(true);
              }}
              className="h-[38px] px-[12px] rounded-[10px] border border-[#E6E8EE] bg-white text-[13px] font-semibold text-[#1E2235] hover:bg-[#F7F8FA] inline-flex items-center gap-[6px] cursor-pointer"
            >
              <Archive className="size-[15px] text-[#4E61F6]" />
              <span>Catat Arsip Semester</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHistoryZip}
              disabled={isZipping || filteredHistory.length === 0}
              className="h-[38px] px-[12px] rounded-[10px] border border-[#4E61F6] bg-white text-[13px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[6px] cursor-pointer disabled:opacity-50"
            >
              <Download className="size-[15px]" />
              <span>{isZipping ? "Menyiapkan..." : "Unduh ZIP Arsip"}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHistoryExcel}
              disabled={isExportingExcel || filteredHistory.length === 0}
              className="h-[38px] px-[14px] rounded-[10px] bg-[#2B8A44] text-[13px] font-semibold text-white hover:bg-[#237238] inline-flex items-center gap-[6px] cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="size-[15px]" />
              <span>
                {isExportingExcel ? "Menyiapkan Excel..." : "Unduh Excel (.xlsx)"}
              </span>
            </button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-[16px]">
        {dbError ? (
          <Alert title="Perhatian Data & Arsip" description={dbError} />
        ) : null}

        {banner ? (
          <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] px-[16px] py-[12px] flex items-center justify-between">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-[18px] text-[#2B8A44]" />
              <p className="text-[14px] font-semibold text-[#131927]">{banner}</p>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="cursor-pointer"
            >
              <X className="size-[16px] text-[#646464]" />
            </button>
          </div>
        ) : null}

        {/* Navigasi Terpisah: Data Semester Aktif vs Riwayat Semester Terdahulu */}
        <div className="flex flex-wrap items-center justify-between gap-[12px]">
          <div className="inline-flex p-[4px] rounded-[14px] bg-white border border-[#E6E8EE] gap-[4px]">
            <button
              type="button"
              onClick={() => {
                setDbError(null);
                setViewMode("aktif");
              }}
              className={`h-[38px] px-[16px] rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-[7px] transition-colors cursor-pointer ${
                viewMode === "aktif"
                  ? "bg-[#4E61F6] text-white"
                  : "text-[#646464] hover:text-[#1E2235]"
              }`}
            >
              <span>
                Semester Aktif
                {activePeriodeInfo
                  ? ` (Sem ${activePeriodeInfo.semester} · ${activePeriodeInfo.tahunAjaran})`
                  : ""}
              </span>
              <span
                className={`px-[7px] py-[1px] rounded-[6px] text-[11px] ${
                  viewMode === "aktif"
                    ? "bg-white/20 text-white"
                    : "bg-[#F7F8FA] text-[#6B7085]"
                }`}
              >
                {anakList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDbError(null);
                setViewMode("riwayat");
              }}
              className={`h-[38px] px-[16px] rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-[7px] transition-colors cursor-pointer ${
                viewMode === "riwayat"
                  ? "bg-[#4E61F6] text-white"
                  : "text-[#646464] hover:text-[#1E2235]"
              }`}
            >
              <History className="size-[15px]" />
              <span>Riwayat Semester Terdahulu</span>
              <span
                className={`px-[7px] py-[1px] rounded-[6px] text-[11px] ${
                  viewMode === "riwayat"
                    ? "bg-white/20 text-white"
                    : "bg-[#F7F8FA] text-[#6B7085]"
                }`}
              >
                {pastPeriods.length} periode
              </span>
            </button>
          </div>
        </div>

        {viewMode === "aktif" ? (
          <>
            {/* Baris Pencarian & Filter Kelas (Semester Aktif) */}
            <div className="flex flex-wrap items-center justify-between gap-[12px]">
              <div className="flex items-center gap-[10px] w-full max-w-[380px] rounded-[12px] border border-[#E5E7EA] bg-white px-[14px] py-[10px]">
                <img src="/icons/search.svg" alt="" width={18} height={18} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama anak atau nomor induk..."
                  className="flex-1 text-[14px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
                />
              </div>

              <select
                value={selectedKelasFilter}
                onChange={(e) => setSelectedKelasFilter(e.target.value)}
                className="h-[42px] px-[14px] rounded-[12px] border border-[#E5E7EA] bg-white text-[14px] font-medium text-[#1E2235]"
              >
                <option value="Semua">Semua Kelas ({anakList.length})</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k} ({anakList.filter((a) => a.kelas === k).length})
                  </option>
                ))}
              </select>
            </div>

            {/* Tabel Data Anak Semester Aktif */}
            <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
              {filtered.length === 0 ? (
                <div className="py-[56px] px-[24px] text-center flex flex-col items-center gap-[8px]">
                  <p className="text-[16px] font-semibold text-[#1E2235]">
                    {search.trim()
                      ? "Data anak tidak ditemukan"
                      : "Belum ada data anak terdaftar"}
                  </p>
                  <p className="text-[14px] text-[#6B7085]">
                    {search.trim()
                      ? "Coba periksa ejaan atau cari dengan nomor induk."
                      : 'Klik tombol "Tambah Anak" atau "Impor Excel" di kanan atas untuk mendaftarkan siswa ke Supabase.'}
                  </p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                      <th className="py-[12px] px-[20px]">No. Induk</th>
                      <th className="py-[12px] px-[16px]">Nama Anak</th>
                      <th className="py-[12px] px-[16px]">Jenis Kelamin</th>
                      <th className="py-[12px] px-[16px]">Tanggal Lahir</th>
                      <th className="py-[12px] px-[16px]">Kelas</th>
                      <th className="py-[12px] px-[16px]">Orang Tua</th>
                      <th className="py-[12px] px-[16px]">Rapor</th>
                      <th className="py-[12px] px-[20px] text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                    {filtered.map((anak) => {
                      const genderLabel = normalizeJenisKelamin(anak.jenisKelamin);
                      return (
                        <tr key={anak.id} className="hover:bg-[#F7F8FA]/60">
                          <td className="py-[14px] px-[20px] font-mono text-[13px] text-[#646464]">
                            {anak.nomorInduk}
                          </td>
                          <td className="py-[14px] px-[16px] font-semibold text-[#1E2235]">
                            {anak.namaAnak}
                          </td>
                          <td className="py-[14px] px-[16px] text-[#1E2235] font-medium">
                            {genderLabel}
                          </td>
                          <td className="py-[14px] px-[16px] text-[#646464]">
                            {anak.tanggalLahir}
                          </td>
                          <td className="py-[14px] px-[16px] text-[#646464]">
                            {anak.kelas}
                          </td>
                          <td className="py-[14px] px-[16px] text-[#646464]">
                            <div>{anak.namaOrangTua}</div>
                            {anak.noTeleponOrtu && anak.noTeleponOrtu !== "-" ? (
                              <div className="text-[12px] text-[#6B7085]">
                                {anak.noTeleponOrtu}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-[14px] px-[16px]">
                            {anak.statusRapor === "Disetujui" ? (
                              <Link
                                href={`/rapor/${anak.id}/pdf?from=operator`}
                                className="h-[26px] px-[10px] rounded-[8px] bg-[#E7F6EE] text-[#2B8A44] text-[12px] font-semibold inline-flex items-center hover:underline"
                              >
                                Unduh PDF
                              </Link>
                            ) : (
                              <span className="h-[26px] px-[10px] rounded-[8px] bg-[#F7F8FA] text-[#6B7085] text-[12px] font-semibold inline-flex items-center">
                                {anak.statusRapor}
                              </span>
                            )}
                          </td>
                          <td className="py-[14px] px-[20px] text-right">
                            <div className="inline-flex items-center gap-[6px]">
                              <button
                                type="button"
                                onClick={() =>
                                  setPortofolioTarget({
                                    anak: {
                                      id: anak.id,
                                      nama: anak.namaAnak,
                                      nomorInduk: anak.nomorInduk,
                                      kelas: anak.kelas,
                                      tanggalLahir: anak.tanggalLahir,
                                      namaOrangTua: anak.namaOrangTua,
                                      noTeleponOrtu: anak.noTeleponOrtu,
                                    },
                                    defaultSemester: "Semua",
                                  })
                                }
                                title={`Lihat Hasil Karya & QR Portofolio ${anak.namaAnak}`}
                                className="h-[30px] px-[10px] rounded-[8px] border border-[#4E61F6]/40 bg-[#EEF0FE]/45 text-[12px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[5px] cursor-pointer"
                              >
                                <ImageIcon className="size-[13px]" />
                                <span>Karya ({karyaCounts[anak.id] ?? 0})</span>
                              </button>
                              <Link
                                href={`/rapor/${anak.id}/pdf?from=operator`}
                                title={`Pratinjau PDF Rapor ${anak.namaAnak}`}
                                className="h-[30px] px-[9px] rounded-[8px] border border-[#E6E8EE] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center gap-[4px]"
                              >
                                <FileText className="size-[13px]" />
                                <span>PDF</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => openEditModal(anak)}
                                aria-label={`Ubah ${anak.namaAnak}`}
                                className="p-[6px] text-[#6B7085] hover:text-[#4E61F6] cursor-pointer"
                              >
                                <Pencil className="size-[15px]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(anak)}
                                aria-label={`Hapus ${anak.namaAnak}`}
                                className="p-[6px] text-[#6B7085] hover:text-[#EE443F] cursor-pointer"
                              >
                                <Trash2 className="size-[16px]" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>
          </>
        ) : (
          <>
            {/* Panel Filter Terstruktur Khusus Riwayat Semester Terdahulu */}
            <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[18px] flex flex-col gap-[14px]">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-[12px]">
                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    1. Pilih Periode Semester Terdahulu
                  </label>
                  <select
                    value={selectedPastPeriodeId ?? ""}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      if (nextId) reloadHistoryForPeriode(nextId);
                    }}
                    className="h-[42px] px-[12px] rounded-[10px] border-[1.5px] border-[#4E61F6]/40 bg-[#EEF0FE]/30 text-[13px] font-semibold text-[#1E2235]"
                  >
                    {pastPeriods.length === 0 ? (
                      <option value="">Belum ada periode selesai</option>
                    ) : (
                      pastPeriods.map((p) => (
                        <option key={p.id} value={p.id}>
                          Semester {p.semester} ({p.semester === "1" ? "Ganjil" : "Genap"}) ·{" "}
                          {p.tahunAjaran}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    2. Filter Kelas
                  </label>
                  <select
                    value={historyKelasFilter}
                    onChange={(e) => setHistoryKelasFilter(e.target.value)}
                    className="h-[42px] px-[12px] rounded-[10px] border border-[#E5E7EA] bg-white text-[13px] font-medium text-[#1E2235]"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {kelasOptions.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    3. Status Rapor Arsip
                  </label>
                  <select
                    value={historyStatusFilter}
                    onChange={(e) => setHistoryStatusFilter(e.target.value)}
                    className="h-[42px] px-[12px] rounded-[10px] border border-[#E5E7EA] bg-white text-[13px] font-medium text-[#1E2235]"
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Diajukan">Diajukan</option>
                    <option value="Draf">Draf</option>
                    <option value="Belum">Belum Ada Rapor</option>
                  </select>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    4. Cari Siswa di Periode Ini
                  </label>
                  <div className="h-[42px] flex items-center gap-[8px] rounded-[10px] border border-[#E5E7EA] bg-white px-[12px]">
                    <img src="/icons/search.svg" alt="" width={16} height={16} />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="Nama atau nomor induk..."
                      className="flex-1 min-w-0 text-[13px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {selectedPastPeriode ? (
                <div className="pt-[8px] border-t border-[#E6E8EE] flex flex-wrap items-center justify-between gap-[8px] text-[12px] text-[#6B7085]">
                  <span>
                    Menampilkan arsip khusus{" "}
                    <strong className="text-[#1E2235]">
                      Semester {selectedPastPeriode.semester} ·{" "}
                      {selectedPastPeriode.tahunAjaran}
                    </strong>{" "}
                    ({formatIsoDateToId(selectedPastPeriode.tanggalMulai)} s.d.{" "}
                    {formatIsoDateToId(selectedPastPeriode.tanggalSelesai)})
                  </span>
                  <span>
                    {filteredHistory.length} dari {historyRows.length} rekaman siswa ditampilkan
                  </span>
                </div>
              ) : null}
            </section>

            {/* 4 Kartu Ringkasan Periode Terpilih */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-[12px]">
              {[
                {
                  label: "Siswa Tercatat di Periode Ini",
                  value: filteredHistory.length,
                  accent: "text-[#1E2235]",
                },
                {
                  label: "Rapor Arsip Disetujui",
                  value: totalHistDisetujui,
                  accent: "text-[#2B8A44]",
                },
                {
                  label: "Partisipasi Kegiatan",
                  value: totalHistKegiatan,
                  accent: "text-[#4E61F6]",
                },
                {
                  label: "Total Catatan Observasi",
                  value: totalHistObservasi,
                  accent: "text-[#1E2235]",
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="bg-white border border-[#E6E8EE] rounded-[14px] px-[16px] py-[14px] flex flex-col gap-[4px]"
                >
                  <span className="text-[12px] text-[#6B7085]">{s.label}</span>
                  <span className={`text-[22px] font-bold ${s.accent}`}>
                    {s.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Tabel Riwayat Semester Terdahulu */}
            <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
              {isLoadingHistory ? (
                <div className="py-[56px] px-[24px] text-center text-[14px] text-[#6B7085]">
                  Memuat riwayat semester dari database Supabase...
                </div>
              ) : filteredHistory.length === 0 ? (
                <div className="py-[56px] px-[24px] text-center flex flex-col items-center gap-[10px]">
                  <p className="text-[16px] font-semibold text-[#1E2235]">
                    Belum ada rekaman siswa pada periode terdahulu ini
                  </p>
                  <p className="text-[14px] text-[#6B7085] max-w-[500px]">
                    Data riwayat tidak digabung dengan semester berjalan agar arsip tetap
                    rapi. Rekaman otomatis muncul setelah siswa memiliki rapor/kegiatan
                    pada periode tersebut, atau Anda dapat mencatat arsip semester sebelumnya.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedPastPeriode) {
                        setArchiveTahun(selectedPastPeriode.tahunAjaran);
                        setArchiveSemester(selectedPastPeriode.semester);
                        setArchiveMulai(selectedPastPeriode.tanggalMulai);
                        setArchiveSelesai(selectedPastPeriode.tanggalSelesai);
                      }
                      setArchiveError("");
                      setShowArchiveModal(true);
                    }}
                    className="mt-[4px] h-[38px] px-[16px] rounded-[10px] bg-[#4E61F6] text-white text-[13px] font-semibold hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
                  >
                    <Archive className="size-[15px]" />
                    <span>Arsipkan Data Siswa ke Periode Ini</span>
                  </button>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                      <th className="py-[12px] px-[20px]">No. Induk</th>
                      <th className="py-[12px] px-[16px]">Nama Anak</th>
                      <th className="py-[12px] px-[16px]">Jenis Kelamin</th>
                      <th className="py-[12px] px-[16px]">Kelas &amp; Guru Mengajar</th>
                      <th className="py-[12px] px-[16px]">Rekam Aktivitas</th>
                      <th className="py-[12px] px-[16px]">Status Rapor Arsip</th>
                      <th className="py-[12px] px-[20px] text-right">
                        Aksi Data Terdahulu
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                    {filteredHistory.map((row) => (
                      <tr key={`${row.idPeriode}-${row.idAnak}`} className="hover:bg-[#F7F8FA]/60">
                        <td className="py-[14px] px-[20px] font-mono text-[13px] text-[#646464]">
                          {row.nomorInduk}
                        </td>
                        <td className="py-[14px] px-[16px]">
                          <p className="font-semibold text-[#1E2235]">
                            {row.namaAnak}
                          </p>
                          <p className="text-[12px] text-[#6B7085]">
                            Ortu: {row.namaOrangTua}
                          </p>
                        </td>
                        <td className="py-[14px] px-[16px] text-[#1E2235] font-medium">
                          {normalizeJenisKelamin(row.jenisKelamin)}
                        </td>
                        <td className="py-[14px] px-[16px]">
                          <p className="font-medium text-[#1E2235]">{row.kelas}</p>
                          <p className="text-[12px] text-[#6B7085]">
                            {row.waliKelas}
                          </p>
                        </td>
                        <td className="py-[14px] px-[16px] text-[13px] text-[#646464]">
                          {row.kegiatanCount} keg · {row.observasiCount} obs ·{" "}
                          {row.karyaCount} karya
                        </td>
                        <td className="py-[14px] px-[16px]">
                          <span
                            className={`h-[26px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
                              row.statusRapor === "Disetujui"
                                ? "bg-[#E7F6EE] text-[#2B8A44]"
                                : row.statusRapor === "Diajukan"
                                  ? "bg-[#EEF0FE] text-[#4E61F6]"
                                  : "bg-[#F7F8FA] text-[#6B7085]"
                            }`}
                          >
                            {row.statusRapor}
                          </span>
                          {row.tanggalDisetujui ? (
                            <p className="text-[11px] text-[#6B7085] mt-[2px]">
                              {row.tanggalDisetujui}
                            </p>
                          ) : null}
                        </td>
                        <td className="py-[14px] px-[20px] text-right">
                          <div className="inline-flex items-center justify-end gap-[6px]">
                            <button
                              type="button"
                              onClick={() =>
                                setPortofolioTarget({
                                  anak: {
                                    id: row.idAnak,
                                    nama: row.namaAnak,
                                    nomorInduk: row.nomorInduk,
                                    kelas: row.kelas,
                                    tanggalLahir: row.tanggalLahir,
                                    namaOrangTua: row.namaOrangTua,
                                    noTeleponOrtu: row.noTeleponOrtu,
                                  },
                                  defaultSemester: row.semester,
                                })
                              }
                              title="Lihat Hasil Karya Semester Ini"
                              className="h-[30px] px-[10px] rounded-[8px] border border-[#4E61F6]/40 bg-[#EEF0FE]/45 text-[12px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[5px] cursor-pointer"
                            >
                              <ImageIcon className="size-[13px]" />
                              <span>Karya ({row.karyaCount})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDetailHistoryRow(row)}
                              title="Lihat detail rekam jejak semester"
                              className="h-[30px] px-[10px] rounded-[8px] border border-[#E6E8EE] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center gap-[5px] cursor-pointer"
                            >
                              <Eye className="size-[13px]" />
                              <span>Detail</span>
                            </button>
                            <Link
                              href={`/rapor/${row.idAnak}/pdf?from=operator&periode=${row.idPeriode}`}
                              title="Pratinjau & Cetak PDF Semester Ini"
                              className="h-[30px] px-[10px] rounded-[8px] border border-[#4E61F6]/40 bg-[#EEF0FE]/40 text-[12px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[5px]"
                            >
                              <FileText className="size-[13px]" />
                              <span>PDF</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEditHistoryModal(row)}
                              title="Ubah status/catatan arsip"
                              className="p-[6px] rounded-[8px] text-[#6B7085] hover:bg-[#EEF0FE] hover:text-[#4E61F6] cursor-pointer"
                            >
                              <Pencil className="size-[14px]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteHistoryTarget(row)}
                              title="Hapus arsip rapor pada semester ini"
                              className="p-[6px] rounded-[8px] text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F] cursor-pointer"
                            >
                              <Trash2 className="size-[14px]" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </>
        )}
      </div>

      {/* Modal Detail Rekam Jejak Semester Terdahulu */}
      {detailHistoryRow ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setDetailHistoryRow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[620px] max-h-[88dvh] overflow-y-auto bg-white rounded-[20px] p-[24px] flex flex-col gap-[16px]"
          >
            <div className="flex items-start justify-between gap-[12px] border-b border-[#E6E8EE] pb-[12px]">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wide text-[#4E61F6]">
                  Arsip Semester {detailHistoryRow.semester} ·{" "}
                  {detailHistoryRow.tahunAjaran}
                </p>
                <h3 className="text-[19px] font-bold text-[#1E2235]">
                  {detailHistoryRow.namaAnak} ({detailHistoryRow.nomorInduk})
                </h3>
                <p className="text-[13px] text-[#6B7085]">
                  {normalizeJenisKelamin(detailHistoryRow.jenisKelamin)} ·{" "}
                  {detailHistoryRow.kelas} · Guru Mengajar:{" "}
                  {detailHistoryRow.waliKelas} · Status Rapor:{" "}
                  <strong>{detailHistoryRow.statusRapor}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailHistoryRow(null)}
                className="p-[6px] text-[#6B7085] hover:text-[#1E2235] cursor-pointer"
              >
                <X className="size-[18px]" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-[10px]">
              {[
                { label: "Kegiatan Diikuti", val: detailHistoryRow.kegiatanCount },
                { label: "Catatan Observasi", val: detailHistoryRow.observasiCount },
                { label: "Hasil Karya", val: detailHistoryRow.karyaCount },
              ].map((x) => (
                <div
                  key={x.label}
                  className="rounded-[12px] bg-[#F7F8FA] border border-[#E6E8EE] p-[12px] text-center"
                >
                  <p className="text-[18px] font-bold text-[#1E2235]">{x.val}</p>
                  <p className="text-[12px] text-[#6B7085]">{x.label}</p>
                </div>
              ))}
            </div>

            {detailHistoryRow.catatanKepala ? (
              <div className="rounded-[12px] bg-[#FFF7E6] border border-[#FFAA00]/50 p-[12px] text-[13px] text-[#1E2235]">
                <strong>Catatan Kepala PAUD / Arsip:</strong>{" "}
                {detailHistoryRow.catatanKepala}
              </div>
            ) : null}

            <div className="flex flex-col gap-[10px]">
              <h4 className="text-[14px] font-bold text-[#1E2235]">
                Narasi Perkembangan Tercatat ({detailHistoryRow.detailAspek.length}{" "}
                Aspek)
              </h4>
              {detailHistoryRow.detailAspek.length === 0 ? (
                <p className="text-[13px] text-[#6B7085] italic">
                  Belum ada rincian narasi per aspek yang tersimpan pada periode ini.
                </p>
              ) : (
                detailHistoryRow.detailAspek.map((d) => (
                  <div
                    key={d.aspek}
                    className="rounded-[12px] border border-[#E6E8EE] p-[12px] flex flex-col gap-[4px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-[#1E2235]">
                        {d.aspek}
                      </span>
                      <span className="px-[8px] py-[2px] rounded-[6px] bg-[#EEF0FE] text-[#4E61F6] text-[11px] font-semibold">
                        {d.capaian}
                      </span>
                    </div>
                    <p className="text-[13px] leading-[20px] text-[#646464]">
                      {d.narasi}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end gap-[10px] pt-[8px] border-t border-[#E6E8EE]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setDetailHistoryRow(null)}
              >
                Tutup
              </Button>
              <Link
                href={`/rapor/${detailHistoryRow.idAnak}/pdf?from=operator&periode=${detailHistoryRow.idPeriode}`}
                className="h-[44px] px-[18px] rounded-[12px] bg-[#4E61F6] text-white text-[14px] font-semibold hover:bg-[#3D50E0] inline-flex items-center gap-[8px]"
              >
                <FileText className="size-[16px]" />
                <span>Buka &amp; Cetak PDF Rapor</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Ubah Status & Catatan Arsip Semester Terdahulu */}
      {editingHistoryRow ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setEditingHistoryRow(null)}
        >
          <form
            onSubmit={handleSaveHistoryEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Ubah Arsip Rapor · {editingHistoryRow.namaAnak}
            </h3>
            <p className="text-[13px] text-[#6B7085]">
              Periode: Semester {editingHistoryRow.semester} ·{" "}
              {editingHistoryRow.tahunAjaran}
            </p>

            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Status Dokumen Rapor Arsip
              </label>
              <select
                value={histStatusDraft}
                onChange={(e) =>
                  setHistStatusDraft(
                    e.target.value as "draf" | "diajukan" | "disetujui"
                  )
                }
                className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
              >
                <option value="disetujui">Disetujui Resmi</option>
                <option value="diajukan">Diajukan</option>
                <option value="draf">Draf</option>
              </select>
            </div>

            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Catatan Arsip / Kepala PAUD (Opsional)
              </label>
              <textarea
                rows={3}
                value={histCatatanDraft}
                onChange={(e) => setHistCatatanDraft(e.target.value)}
                placeholder="Contoh: Rapor fisik telah diserahkan kepada orang tua"
                className="w-full rounded-[12px] border-[1.5px] border-[#E5E7EA] p-[12px] text-[14px] text-[#131927] focus:border-[#4E61F6] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setEditingHistoryRow(null)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isSavingHistEdit}>
                {isSavingHistEdit ? "Menyimpan..." : "Simpan Arsip"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Hapus Arsip Rapor pada Periode Terdahulu */}
      {deleteHistoryTarget ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setDeleteHistoryTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[12px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Hapus Arsip Rapor Periode Ini?
            </h3>
            <p className="text-[14px] text-[#6B7085]">
              Arsip rapor <strong>{deleteHistoryTarget.namaAnak}</strong> pada
              Semester {deleteHistoryTarget.semester} ({deleteHistoryTarget.tahunAjaran})
              akan dihapus tanpa menghapus profil utama siswa.
            </p>
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setDeleteHistoryTarget(null)}
              >
                Batal
              </Button>
              <button
                type="button"
                onClick={handleConfirmDeleteHistory}
                className="h-[42px] px-[16px] rounded-[12px] bg-[#EE443F] text-white text-[14px] font-semibold cursor-pointer"
              >
                Ya, Hapus Arsip
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Catat / Arsipkan Periode Semester Terdahulu */}
      {showArchiveModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowArchiveModal(false)}
        >
          <form
            onSubmit={handleCreateArchivePeriode}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Catat / Arsipkan Riwayat Semester Terdahulu
            </h3>
            <p className="text-[13px] text-[#6B7085]">
              Gunakan fitur ini untuk merekam arsip rapor semester yang telah lewat
              ke database Supabase agar dapat difilter dan diunduh ke Excel kapan saja.
            </p>

            {archiveError ? (
              <Alert title="Gagal menyimpan arsip" description={archiveError} />
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Tahun Ajaran Terdahulu"
                placeholder="Contoh: 2025/2026"
                value={archiveTahun}
                onChange={(e) => setArchiveTahun(e.target.value)}
              />
              <div className="flex flex-col gap-[8px]">
                <label className="text-[15px] font-medium leading-[22px] text-[#131927]">
                  Semester
                </label>
                <select
                  value={archiveSemester}
                  onChange={(e) =>
                    setArchiveSemester(e.target.value as "1" | "2")
                  }
                  className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  <option value="1">Semester 1 (Ganjil)</option>
                  <option value="2">Semester 2 (Genap)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Tanggal Mulai"
                type="date"
                value={archiveMulai}
                onChange={(e) => setArchiveMulai(e.target.value)}
              />
              <Input
                label="Tanggal Selesai"
                type="date"
                min={archiveMulai}
                value={archiveSelesai}
                onChange={(e) => setArchiveSelesai(e.target.value)}
              />
            </div>

            <label className="rounded-[12px] bg-[#F7F8FA] border border-[#E6E8EE] p-[12px] flex items-start gap-[10px] cursor-pointer">
              <input
                type="checkbox"
                checked={archiveCopyStudents}
                onChange={(e) => setArchiveCopyStudents(e.target.checked)}
                className="mt-[3px] size-[16px] accent-[#4E61F6]"
              />
              <span className="text-[13px] leading-[19px] text-[#1E2235]">
                Sertakan salinan arsip rapor untuk siswa terdaftar ke periode ini
                (menggunakan templat narasi kurikulum di database).
              </span>
            </label>

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowArchiveModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isCreatingArchive}>
                {isCreatingArchive ? "Menyimpan..." : "Simpan Arsip Semester"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Tambah / Ubah Data Anak (Semester Aktif) */}
      {showFormModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowFormModal(false)}
        >
          <form
            onSubmit={handleSubmitAnak}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] max-h-[90dvh] overflow-y-auto bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              {editingAnak ? "Ubah Data Anak" : "Tambah Data Anak"}
            </h3>
            {formError ? (
              <p className="rounded-[10px] bg-[#FDECEC] px-[12px] py-[8px] text-[13px] font-medium text-[#EE443F]">
                {formError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Nomor Induk / NIK"
                placeholder="Contoh: 2026001"
                value={nomorInduk}
                onChange={(e) => setNomorInduk(e.target.value)}
              />
              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Kelas
                </label>
                <select
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  className="h-[48px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  {kelasOptions.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Input
              label="Nama Lengkap Anak"
              placeholder="Contoh: Fawaz Pratama"
              value={namaAnak}
              onChange={(e) => setNamaAnak(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Jenis Kelamin
                </label>
                <select
                  value={jenisKelamin}
                  onChange={(e) =>
                    setJenisKelamin(e.target.value as JenisKelaminLabel)
                  }
                  className="h-[48px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  <option value="Laki-Laki">Laki-Laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>
              <Input
                label="Tanggal Lahir"
                type="date"
                max={maxBirthDate}
                value={tanggalLahir}
                onChange={(e) => setTanggalLahir(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Nama Orang Tua / Wali"
                placeholder="Contoh: Ibu Mariyana"
                value={namaOrangTua}
                onChange={(e) => setNamaOrangTua(e.target.value)}
              />
              <Input
                label="No. Telepon Orang Tua"
                placeholder="Contoh: 0812-3456-7890"
                value={noTeleponOrtu}
                onChange={(e) => setNoTeleponOrtu(e.target.value)}
              />
            </div>

            <Input
              label="Alamat / Catatan Khusus (Opsional)"
              placeholder="Contoh: RW 06 RT 02"
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
            />

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowFormModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Simpan Data"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Impor Excel (.xlsx / .csv) + Unduh Template */}
      {showImportModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowImportModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] max-h-[90dvh] overflow-y-auto bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <div className="flex items-start justify-between gap-[12px]">
              <div>
                <h3 className="text-[18px] font-bold text-[#1E2235]">
                  Impor Data Anak dari Excel
                </h3>
                <p className="text-[13px] text-[#6B7085]">
                  Unduh template resmi, isi di Microsoft Excel / Google Sheets, lalu
                  unggah kembali ke sini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadAnakExcelTemplate()}
                className="shrink-0 h-[36px] px-[12px] rounded-[10px] border border-[#2B8A44] bg-[#E7F6EE] text-[#2B8A44] text-[12px] font-semibold inline-flex items-center gap-[6px] hover:bg-[#D5F0E0] cursor-pointer"
              >
                <Download className="size-[14px]" />
                <span>Unduh Template .xlsx</span>
              </button>
            </div>

            {importError ? (
              <Alert title="Gagal memproses file" description={importError} />
            ) : null}

            <input
              ref={importFileRef}
              type="file"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={handlePickImportFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="w-full rounded-[14px] border-[1.5px] border-dashed border-[#4E61F6]/50 bg-[#EEF0FE]/40 hover:bg-[#EEF0FE]/80 py-[28px] px-[16px] text-center flex flex-col items-center gap-[8px] transition-colors cursor-pointer"
            >
              <Upload className="size-[30px] text-[#4E61F6]" />
              <p className="text-[14px] font-semibold text-[#1E2235]">
                {importFileName
                  ? `File dipilih: ${importFileName}`
                  : "Klik di sini untuk memilih file Excel (.xlsx / .csv)"}
              </p>
              <p className="text-[12px] text-[#6B7085]">
                Kolom: Nomor_Induk, Nama_Lengkap_Anak, Kelas, Jenis_Kelamin
                (Laki-Laki / Perempuan), Tanggal_Lahir, Nama_Orang_Tua,
                No_Telepon_Orang_Tua, Alamat
              </p>
            </button>

            {importPreviewRows.length > 0 ? (
              <div className="border border-[#E6E8EE] rounded-[12px] overflow-hidden">
                <div className="bg-[#F7F8FA] px-[14px] py-[8px] text-[12px] font-semibold text-[#1E2235] border-b border-[#E6E8EE] flex items-center justify-between">
                  <span>
                    Pratinjau: {validImportRows.length} baris baru siap diimpor
                  </span>
                  {duplicateImportCount > 0 ? (
                    <span className="text-[#EE443F]">
                      {duplicateImportCount} baris duplikat ditolak
                    </span>
                  ) : null}
                </div>
                <div className="max-h-[180px] overflow-y-auto divide-y divide-[#E6E8EE] text-[13px]">
                  {importPreviewRows.map((row, idx) => (
                    <div
                      key={`${row.nomorInduk}-${idx}`}
                      className={`px-[14px] py-[8px] flex items-center justify-between gap-[8px] ${
                        row.duplicateReason ? "bg-[#FDECEC]/40" : ""
                      }`}
                    >
                      <div>
                        <span className="font-mono text-[12px] text-[#6B7085] mr-[8px]">
                          {row.nomorInduk}
                        </span>
                        <span className="font-semibold text-[#1E2235]">
                          {row.namaAnak}
                        </span>
                      </div>
                      {row.duplicateReason ? (
                        <span className="text-[11px] font-semibold px-[8px] py-[2px] rounded-[6px] bg-[#FDECEC] text-[#EE443F]">
                          {row.duplicateReason}
                        </span>
                      ) : (
                        <span className="text-[12px] text-[#2B8A44] font-medium">
                          Valid · {row.kelas} · {row.jenisKelamin}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-[10px] pt-[4px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowImportModal(false)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                fullWidth={false}
                disabled={isImporting || validImportRows.length === 0}
                onClick={handleProcessImport}
              >
                {isImporting
                  ? "Menyimpan ke Database..."
                  : `Proses Impor (${validImportRows.length} Valid)`}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Konfirmasi Hapus Anak (Semester Aktif) */}
      {deleteTarget ? (
        <div className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]">
          <div className="w-full max-w-[400px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[12px]">
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Hapus data {deleteTarget.namaAnak}?
            </h3>
            <p className="text-[14px] text-[#6B7085]">
              Data yang sudah dihapus dari database tidak dapat dikembalikan.
            </p>
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </Button>
              <button
                type="button"
                onClick={handleDelete}
                className="h-[40px] px-[16px] rounded-[12px] bg-[#EE443F] text-white text-[14px] font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Portofolio Hasil Karya Anak + QR & Share WA Orang Tua */}
      {portofolioTarget ? (
        <PortofolioKaryaModal
          anak={portofolioTarget.anak}
          defaultSemester={portofolioTarget.defaultSemester}
          onClose={() => setPortofolioTarget(null)}
        />
      ) : null}
    </DesktopShell>
  );
}
