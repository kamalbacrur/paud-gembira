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
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { DetailBiodataAnakSheet } from "@/components/desktop/DetailBiodataAnakSheet";
import { PortofolioKaryaModal } from "@/components/desktop/PortofolioKaryaModal";
import {
  paginateItems,
  TablePaginationBar,
  type PageSizeOption,
} from "@/components/desktop/TablePaginationBar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import type {
  AnakCmsItem,
  KelasCmsItem,
  PeriodeCmsItem,
  SemesterHistoryRow,
} from "@/lib/data/cmsStore";
import {
  AGAMA_OPTIONS,
  loadRaporList,
  normalizeAgama,
  normalizeJenisKelamin,
  type AgamaOption,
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
import {
  formatIsoDateLongNoDay,
  formatIsoDateToId,
  getWibIsoDate,
} from "@/lib/utils/wibDate";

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
  const [selectedRaporFilter, setSelectedRaporFilter] = useState<
    "Semua" | "siap" | "draf_proses" | "Diajukan" | "Draf" | "Belum"
  >("Semua");
  const [search, setSearch] = useState("");
  const [pageAktif, setPageAktif] = useState(1);
  const [pageSizeAktif, setPageSizeAktif] = useState<PageSizeOption>(15);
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
  const [pageHistory, setPageHistory] = useState(1);
  const [pageSizeHistory, setPageSizeHistory] = useState<PageSizeOption>(15);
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

  // Modal Tambah / Edit Anak (Semester Aktif — Sesuai Keterangan Diri Anak Rapor)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingAnak, setEditingAnak] = useState<AnakCmsItem | null>(null);
  const [nomorInduk, setNomorInduk] = useState("");
  const [namaAnak, setNamaAnak] = useState("");
  const [namaPanggilan, setNamaPanggilan] = useState("");
  const [kelas, setKelas] = useState("Kelas A");
  const [jenisKelamin, setJenisKelamin] =
    useState<JenisKelaminLabel>("Laki-Laki");
  const [tempatLahir, setTempatLahir] = useState("");
  const [tanggalLahir, setTanggalLahir] = useState("2021-06-15");
  const [maxBirthDate, setMaxBirthDate] = useState("2026-12-31");
  const [agama, setAgama] = useState<AgamaOption>("Islam");
  const [anakKe, setAnakKe] = useState("");
  const [namaOrangTua, setNamaOrangTua] = useState("");
  const [noTeleponOrtu, setNoTeleponOrtu] = useState("");
  const [pekerjaanAyah, setPekerjaanAyah] = useState("");
  const [pekerjaanIbu, setPekerjaanIbu] = useState("");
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

  // Panel Slide-Over Detail Biodata Lengkap Anak (Opsi 1)
  const [detailAnak, setDetailAnak] = useState<AnakCmsItem | null>(null);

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
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const statusParam = params.get("status");
        const tabParam = params.get("tab");
        if (tabParam === "riwayat") {
          setViewMode("riwayat");
        }
        if (
          statusParam === "siap" ||
          statusParam === "draf_proses" ||
          statusParam === "Diajukan" ||
          statusParam === "Draf" ||
          statusParam === "Belum"
        ) {
          setSelectedRaporFilter(statusParam);
        }
      }
      reloadData().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const openAddModal = () => {
    setEditingAnak(null);
    setNomorInduk("");
    setNamaAnak("");
    setNamaPanggilan("");
    setKelas(kelasOptions[0] ?? "Kelas A");
    setJenisKelamin("Laki-Laki");
    setTempatLahir("Jakarta");
    setTanggalLahir("2021-06-15");
    setAgama("Islam");
    setAnakKe("");
    setNamaOrangTua("");
    setNoTeleponOrtu("");
    setPekerjaanAyah("");
    setPekerjaanIbu("");
    setAlamat("");
    setFormError("");
    setShowFormModal(true);
  };

  const openEditModal = (anak: AnakCmsItem) => {
    setEditingAnak(anak);
    setNomorInduk(anak.nomorInduk);
    setNamaAnak(anak.namaAnak);
    setNamaPanggilan(anak.namaPanggilan ?? "");
    setKelas(anak.kelas);
    setJenisKelamin(normalizeJenisKelamin(anak.jenisKelamin));
    setTempatLahir(anak.tempatLahir ?? "");
    setTanggalLahir(anak.tanggalLahir);
    setAgama(normalizeAgama(anak.agama));
    setAnakKe(anak.anakKe ?? "");
    setNamaOrangTua(anak.namaOrangTua);
    setNoTeleponOrtu(anak.noTeleponOrtu === "-" ? "" : anak.noTeleponOrtu);
    setPekerjaanAyah(anak.pekerjaanAyah ?? "");
    setPekerjaanIbu(anak.pekerjaanIbu ?? "");
    setAlamat(anak.alamat ?? "");
    setFormError("");
    setShowFormModal(true);
  };

  const q = search.trim().toLowerCase();
  const kelasScopedAnak = anakList.filter(
    (a) => selectedKelasFilter === "Semua" || a.kelas === selectedKelasFilter
  );
  const siapUnduhCount = kelasScopedAnak.filter(
    (a) => a.statusRapor === "Disetujui"
  ).length;
  const drafProsesCount = kelasScopedAnak.filter(
    (a) => a.statusRapor !== "Disetujui"
  ).length;
  const menungguKepsekCount = kelasScopedAnak.filter(
    (a) => a.statusRapor === "Diajukan"
  ).length;
  const drafGuruCount = kelasScopedAnak.filter(
    (a) => a.statusRapor === "Draf"
  ).length;
  const belumDisusunCount = kelasScopedAnak.filter(
    (a) => a.statusRapor === "Belum"
  ).length;

  const filtered = kelasScopedAnak.filter((a) => {
    if (selectedRaporFilter === "siap" && a.statusRapor !== "Disetujui") {
      return false;
    }
    if (selectedRaporFilter === "draf_proses" && a.statusRapor === "Disetujui") {
      return false;
    }
    if (
      (selectedRaporFilter === "Diajukan" ||
        selectedRaporFilter === "Draf" ||
        selectedRaporFilter === "Belum") &&
      a.statusRapor !== selectedRaporFilter
    ) {
      return false;
    }
    return q
      ? a.namaAnak.toLowerCase().includes(q) ||
          a.nomorInduk.toLowerCase().includes(q)
      : true;
  });

  const hasActiveFilter =
    Boolean(q) ||
    selectedKelasFilter !== "Semua" ||
    selectedRaporFilter !== "Semua";

  const getOperatorRaporBadge = (status: AnakCmsItem["statusRapor"]) => {
    if (status === "Disetujui") {
      return { label: "Siap Diunduh", variant: "success" as const };
    }
    if (status === "Diajukan") {
      return { label: "Menunggu Kepsek", variant: "secondary" as const };
    }
    if (status === "Draf") {
      return { label: "Draf Guru", variant: "warning" as const };
    }
    return { label: "Belum Disusun", variant: "muted" as const };
  };

  const { paginated: paginatedAktif, safePage: safePageAktif } = paginateItems(
    filtered,
    pageAktif,
    pageSizeAktif
  );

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

  const { paginated: paginatedHistory, safePage: safePageHistory } =
    paginateItems(filteredHistory, pageHistory, pageSizeHistory);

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
        "NISN, nama anak, tanggal lahir, dan nama orang tua wajib diisi."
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
        `NISN "${nomorInduk.trim()}" sudah terdaftar atas nama ${duplicateInduk.namaAnak}.`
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
        `Anak "${namaAnak.trim()}" dengan tanggal lahir ${tanggalLahir} sudah terdaftar (NISN: ${duplicateNamaDob.nomorInduk}).`
      );
      return;
    }

    setIsSaving(true);
    try {
      if (editingAnak) {
        const res = await updateAnakInSupabase(editingAnak.id, {
          nomorInduk: nomorInduk.trim(),
          namaAnak: namaAnak.trim(),
          namaPanggilan: namaPanggilan.trim(),
          kelas,
          jenisKelamin,
          tempatLahir: tempatLahir.trim(),
          tanggalLahir,
          agama,
          anakKe: anakKe.trim(),
          namaOrangTua: namaOrangTua.trim(),
          noTeleponOrtu: noTeleponOrtu.trim() || "-",
          pekerjaanAyah: pekerjaanAyah.trim(),
          pekerjaanIbu: pekerjaanIbu.trim(),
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
          namaPanggilan: namaPanggilan.trim(),
          kelas,
          jenisKelamin,
          tempatLahir: tempatLahir.trim(),
          tanggalLahir,
          agama,
          anakKe: anakKe.trim(),
          namaOrangTua: namaOrangTua.trim(),
          noTeleponOrtu: noTeleponOrtu.trim() || "-",
          pekerjaanAyah: pekerjaanAyah.trim(),
          pekerjaanIbu: pekerjaanIbu.trim(),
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
          duplicateReason = "NISN sudah terdaftar";
        } else if (existingNamaDobSet.has(namaDobKey)) {
          duplicateReason = "Nama & Tgl Lahir sudah ada";
        } else if (seenIndukInFile.has(indukKey)) {
          duplicateReason = "NISN ganda di file Excel";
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
      // Mengunduh SELURUH hasil filter (filtered), tidak terpotong oleh halaman pagination aktif
      await downloadRaporKelasZip(
        filtered,
        raporList,
        selectedKelasFilter === "Semua" ? "Semua_Kelas" : selectedKelasFilter
      );
      setBanner(
        `Arsip ZIP seluruh data terfilter (${filtered.length} anak) berhasil dibuat dan diunduh ke perangkat Anda.`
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
          <div className="flex flex-wrap items-center gap-[8px]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setImportError(null);
                setImportFileName(null);
                setImportPreviewRows([]);
                setShowImportModal(true);
              }}
            >
              <FileSpreadsheet className="size-[15px] text-[#2B8A44]" />
              <span>Impor Excel</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadZip}
              disabled={isZipping || filtered.length === 0}
              className="border-[#4E61F6] text-[#4E61F6] hover:bg-[#EEF0FE]"
            >
              <Download className="size-[15px]" />
              <span>
                {isZipping
                  ? "Menyiapkan ZIP..."
                  : selectedRaporFilter === "siap"
                    ? `Unduh ZIP Siap Cetak (${filtered.length})`
                    : `Unduh ZIP ${selectedKelasFilter === "Semua" ? "Rapor" : selectedKelasFilter} (${filtered.length})`}
              </span>
            </Button>
            <Button type="button" size="sm" onClick={openAddModal}>
              <Plus className="size-[16px]" />
              <span>Tambah Anak</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-[8px]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setArchiveError("");
                setShowArchiveModal(true);
              }}
            >
              <Archive className="size-[15px] text-[#4E61F6]" />
              <span>Catat Arsip Semester</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadHistoryZip}
              disabled={isZipping || filteredHistory.length === 0}
              className="border-[#4E61F6] text-[#4E61F6] hover:bg-[#EEF0FE]"
            >
              <Download className="size-[15px]" />
              <span>{isZipping ? "Menyiapkan..." : "Unduh ZIP Arsip"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleDownloadHistoryExcel}
              disabled={isExportingExcel || filteredHistory.length === 0}
              className="bg-[#2B8A44] hover:bg-[#237238]"
            >
              <FileSpreadsheet className="size-[15px]" />
              <span>
                {isExportingExcel ? "Menyiapkan Excel..." : "Unduh Excel (.xlsx)"}
              </span>
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-[16px]">
        {dbError ? (
          <Alert title="Perhatian Data & Arsip" description={dbError} />
        ) : null}

        {banner ? (
          <Alert variant="success" className="flex items-center justify-between py-3 px-4">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-[18px] text-[#1A7F4B] shrink-0" />
              <AlertDescription className="text-[14px] font-semibold text-[#131927]">
                {banner}
              </AlertDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setBanner(null)}
              className="size-7 text-[#646464] hover:text-[#131927]"
            >
              <X className="size-[16px]" />
            </Button>
          </Alert>
        ) : null}

        {/* Navigasi Terpisah: Data Semester Aktif vs Riwayat Semester Terdahulu */}
        <div className="flex items-center justify-between gap-[12px] overflow-x-auto pb-0.5">
          <div className="inline-flex p-[4px] rounded-[14px] bg-white border border-[#E6E8EE] gap-[4px] shrink-0">
            <Button
              type="button"
              variant={viewMode === "aktif" ? "default" : "ghost"}
              size="sm"
              onClick={() => {
                setDbError(null);
                setViewMode("aktif");
              }}
              className={
                viewMode === "aktif"
                  ? "h-[38px] px-[16px]"
                  : "h-[38px] px-[16px] text-[#646464] hover:text-[#1E2235]"
              }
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
            </Button>

            <Button
              type="button"
              variant={viewMode === "riwayat" ? "default" : "ghost"}
              size="sm"
              onClick={() => {
                setDbError(null);
                setViewMode("riwayat");
              }}
              className={
                viewMode === "riwayat"
                  ? "h-[38px] px-[16px]"
                  : "h-[38px] px-[16px] text-[#646464] hover:text-[#1E2235]"
              }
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
            </Button>
          </div>
        </div>

        {viewMode === "aktif" ? (
          <>
            {/* Ringkasan Cepat & Filter 1-Klik Status Rapor Semester Aktif */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedRaporFilter("Semua");
                  setPageAktif(1);
                }}
                className={`text-left rounded-[14px] border p-3.5 transition-all cursor-pointer ${
                  selectedRaporFilter === "Semua"
                    ? "border-[#4E61F6] bg-[#EEF0FE]/45 shadow-xs"
                    : "border-[#E6E8EE] bg-white hover:border-[#4E61F6]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#6B7085]">
                    Semua Siswa{" "}
                    {selectedKelasFilter !== "Semua"
                      ? `(${selectedKelasFilter})`
                      : ""}
                  </span>
                  <Badge variant="outline" className="rounded-[6px] text-[11px]">
                    Total
                  </Badge>
                </div>
                <p className="mt-1 text-[22px] font-bold text-[#1E2235] leading-tight">
                  {kelasScopedAnak.length}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#6B7085]">
                  Seluruh biodata siswa semester aktif
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedRaporFilter(
                    selectedRaporFilter === "siap" ? "Semua" : "siap"
                  );
                  setPageAktif(1);
                }}
                className={`text-left rounded-[14px] border p-3.5 transition-all cursor-pointer ${
                  selectedRaporFilter === "siap"
                    ? "border-[#1A7F4B] bg-[#E7F6EE]/60 shadow-xs"
                    : "border-[#E6E8EE] bg-white hover:border-[#1A7F4B]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#1A7F4B]">
                    Rapor Siap Diunduh
                  </span>
                  <Badge variant="success" className="rounded-[6px] text-[11px]">
                    Disetujui
                  </Badge>
                </div>
                <p className="mt-1 text-[22px] font-bold text-[#1A7F4B] leading-tight">
                  {siapUnduhCount}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#6B7085]">
                  Sudah disahkan Kepala PAUD &amp; siap cetak PDF
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedRaporFilter(
                    selectedRaporFilter === "draf_proses"
                      ? "Semua"
                      : "draf_proses"
                  );
                  setPageAktif(1);
                }}
                className={`text-left rounded-[14px] border p-3.5 transition-all cursor-pointer ${
                  selectedRaporFilter === "draf_proses" ||
                  selectedRaporFilter === "Diajukan" ||
                  selectedRaporFilter === "Draf" ||
                  selectedRaporFilter === "Belum"
                    ? "border-[#C87A0A] bg-[#FFF1DB]/55 shadow-xs"
                    : "border-[#E6E8EE] bg-white hover:border-[#C87A0A]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#C87A0A]">
                    Masih Draf / Proses
                  </span>
                  <Badge variant="warning" className="rounded-[6px] text-[11px]">
                    Belum Final
                  </Badge>
                </div>
                <p className="mt-1 text-[22px] font-bold text-[#C87A0A] leading-tight">
                  {drafProsesCount}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#6B7085]">
                  {menungguKepsekCount} menunggu Kepsek · {drafGuruCount} draf ·{" "}
                  {belumDisusunCount} belum
                </p>
              </button>
            </div>

            {/* Baris Pencarian, Filter Kelas & Filter Status Rapor (Semester Aktif) */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-[10px]">
              <div className="w-full lg:max-w-[360px]">
                <Input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPageAktif(1);
                  }}
                  placeholder="Cari nama anak atau NISN..."
                  leftIcon={<Search className="size-[17px]" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-[10px] w-full lg:w-auto">
                <div className="w-full lg:w-[195px]">
                  <NativeSelect
                    value={selectedKelasFilter}
                    onChange={(e) => {
                      setSelectedKelasFilter(e.target.value);
                      setPageAktif(1);
                    }}
                  >
                    <option value="Semua">Semua Kelas ({anakList.length})</option>
                    {kelasOptions.map((k) => (
                      <option key={k} value={k}>
                        {k} ({anakList.filter((a) => a.kelas === k).length})
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div className="w-full lg:w-[255px]">
                  <NativeSelect
                    value={selectedRaporFilter}
                    onChange={(e) => {
                      setSelectedRaporFilter(
                        e.target.value as typeof selectedRaporFilter
                      );
                      setPageAktif(1);
                    }}
                  >
                    <option value="Semua">
                      Semua Status Rapor ({kelasScopedAnak.length})
                    </option>
                    <option value="siap">
                      Siap Diunduh / Disetujui ({siapUnduhCount})
                    </option>
                    <option value="draf_proses">
                      Masih Draf / Proses ({drafProsesCount})
                    </option>
                    <option value="Diajukan">
                      ↳ Menunggu Kepsek ({menungguKepsekCount})
                    </option>
                    <option value="Draf">↳ Draf Guru ({drafGuruCount})</option>
                    <option value="Belum">
                      ↳ Belum Disusun ({belumDisusunCount})
                    </option>
                  </NativeSelect>
                </div>

                {hasActiveFilter ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setSelectedKelasFilter("Semua");
                      setSelectedRaporFilter("Semua");
                      setPageAktif(1);
                    }}
                    className="sm:col-span-2 lg:w-auto text-[#6B7085] hover:text-[#1E2235]"
                  >
                    <X className="size-[14px]" />
                    <span>Reset Filter</span>
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Tabel Data Anak Semester Aktif */}
            <Card className="p-0 gap-0 overflow-hidden">
              {filtered.length === 0 ? (
                <div className="py-[56px] px-[24px] text-center flex flex-col items-center gap-[8px]">
                  <p className="text-[16px] font-semibold text-[#1E2235]">
                    {hasActiveFilter
                      ? "Tidak ada data anak yang sesuai filter"
                      : "Belum ada data anak terdaftar"}
                  </p>
                  <p className="text-[14px] text-[#6B7085]">
                    {hasActiveFilter
                      ? "Ubah pilihan filter status rapor/kelas atau periksa kata kunci pencarian."
                      : 'Klik tombol "Tambah Anak" atau "Impor Excel" di kanan atas untuk mendaftarkan siswa ke Supabase.'}
                  </p>
                  {hasActiveFilter ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-1"
                      onClick={() => {
                        setSearch("");
                        setSelectedKelasFilter("Semua");
                        setSelectedRaporFilter("Semua");
                      }}
                    >
                      Tampilkan Semua Siswa
                    </Button>
                  ) : null}
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>NISN</TableHead>
                        <TableHead>Nama Anak</TableHead>
                        <TableHead>JK &amp; TTL</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead>Orang Tua</TableHead>
                        <TableHead>Status Rapor</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedAktif.map((anak) => {
                      const genderLabel = normalizeJenisKelamin(anak.jenisKelamin);
                      const raporBadge = getOperatorRaporBadge(anak.statusRapor);
                      const isRaporReady = anak.statusRapor === "Disetujui";
                      return (
                        <TableRow key={anak.id}>
                          <TableCell className="font-mono text-[13px] text-[#646464]">
                            {anak.nomorInduk}
                          </TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => setDetailAnak(anak)}
                              className="text-left group cursor-pointer"
                            >
                              <div className="font-semibold text-[#1E2235] group-hover:text-[#4E61F6] group-hover:underline">
                                {anak.namaAnak}
                              </div>
                              {anak.namaPanggilan ? (
                                <div className="text-[12px] text-[#6B7085]">
                                  Panggilan: {anak.namaPanggilan}
                                </div>
                              ) : null}
                            </button>
                          </TableCell>
                          <TableCell>
                            <div className="text-[#1E2235] font-medium">
                              {genderLabel}
                            </div>
                            <div className="text-[12px] text-[#6B7085]">
                              {(() => {
                                const dobLong =
                                  formatIsoDateLongNoDay(anak.tanggalLahir) ||
                                  anak.tanggalLahir;
                                return anak.tempatLahir
                                  ? `${anak.tempatLahir}, ${dobLong}`
                                  : dobLong;
                              })()}
                            </div>
                          </TableCell>
                          <TableCell className="text-[#646464]">
                            {anak.kelas}
                          </TableCell>
                          <TableCell className="text-[#646464]">
                            <div>{anak.namaOrangTua}</div>
                            {anak.noTeleponOrtu && anak.noTeleponOrtu !== "-" ? (
                              <div className="text-[12px] text-[#6B7085]">
                                {anak.noTeleponOrtu}
                              </div>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={raporBadge.variant}
                              className="rounded-[8px] px-[10px] py-1"
                            >
                              {raporBadge.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-[5px]">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setDetailAnak(anak)}
                                title={`Lihat biodata lengkap ${anak.namaAnak}`}
                                className="h-[30px] px-2.5 text-[12px]"
                              >
                                <Eye className="size-[13px]" />
                                <span>Detail</span>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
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
                                className="h-[30px] px-2.5 text-[12px] border border-[#4E61F6]/30"
                              >
                                <ImageIcon className="size-[13px]" />
                                <span>Karya ({karyaCounts[anak.id] ?? 0})</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className={
                                  isRaporReady
                                    ? "h-[30px] px-2.5 text-[12px] border-[#1A7F4B]/45 bg-[#E7F6EE]/40 text-[#1A7F4B] hover:bg-[#E7F6EE] hover:text-[#15683D]"
                                    : "h-[30px] px-2.5 text-[12px]"
                                }
                              >
                                <Link
                                  href={`/rapor/${anak.id}/pdf?from=operator`}
                                  title={
                                    isRaporReady
                                      ? `Unduh PDF Rapor Resmi ${anak.namaAnak}`
                                      : `Pratinjau Draf Rapor ${anak.namaAnak}`
                                  }
                                >
                                  {isRaporReady ? (
                                    <Download className="size-[13px]" />
                                  ) : (
                                    <FileText className="size-[13px]" />
                                  )}
                                  <span>
                                    {isRaporReady ? "Unduh PDF" : "Draf PDF"}
                                  </span>
                                </Link>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditModal(anak)}
                                aria-label={`Ubah ${anak.namaAnak}`}
                                className="size-8 text-[#6B7085] hover:text-[#4E61F6]"
                              >
                                <Pencil className="size-[15px]" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteTarget(anak)}
                                aria-label={`Hapus ${anak.namaAnak}`}
                                className="size-8 text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F]"
                              >
                                <Trash2 className="size-[16px]" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                <TablePaginationBar
                  totalItems={filtered.length}
                  currentPage={safePageAktif}
                  pageSize={pageSizeAktif}
                  onPageChange={setPageAktif}
                  onPageSizeChange={setPageSizeAktif}
                  itemLabel="siswa"
                />
              </>
              )}
            </Card>
          </>
        ) : (
          <>
            {/* Panel Filter Terstruktur Khusus Riwayat Semester Terdahulu */}
            <Card className="p-[18px] gap-[14px]">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-[12px]">
                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    1. Pilih Periode Semester Terdahulu
                  </label>
                  <NativeSelect
                    value={selectedPastPeriodeId ?? ""}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setPageHistory(1);
                      if (nextId) reloadHistoryForPeriode(nextId);
                    }}
                    className="border-[#4E61F6]/40 bg-[#EEF0FE]/30 font-semibold"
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
                  </NativeSelect>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    2. Filter Kelas
                  </label>
                  <NativeSelect
                    value={historyKelasFilter}
                    onChange={(e) => {
                      setHistoryKelasFilter(e.target.value);
                      setPageHistory(1);
                    }}
                  >
                    <option value="Semua">Semua Kelas</option>
                    {kelasOptions.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    3. Status Rapor Arsip
                  </label>
                  <NativeSelect
                    value={historyStatusFilter}
                    onChange={(e) => {
                      setHistoryStatusFilter(e.target.value);
                      setPageHistory(1);
                    }}
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Diajukan">Diajukan</option>
                    <option value="Draf">Draf</option>
                    <option value="Belum">Belum Ada Rapor</option>
                  </NativeSelect>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[12px] font-semibold text-[#6B7085]">
                    4. Cari Siswa di Periode Ini
                  </label>
                  <Input
                    type="text"
                    value={historySearch}
                    onChange={(e) => {
                      setHistorySearch(e.target.value);
                      setPageHistory(1);
                    }}
                    placeholder="Nama atau NISN..."
                    leftIcon={<Search className="size-[16px]" />}
                    className="h-10 text-[13px]"
                  />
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
            </Card>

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
                <Card
                  key={s.label}
                  className="rounded-[14px] px-[16px] py-[14px] gap-[4px]"
                >
                  <span className="text-[12px] text-[#6B7085]">{s.label}</span>
                  <span className={`text-[22px] font-bold ${s.accent}`}>
                    {s.value}
                  </span>
                </Card>
              ))}
            </div>

            {/* Tabel Riwayat Semester Terdahulu */}
            <Card className="p-0 gap-0 overflow-hidden">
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
                  <Button
                    type="button"
                    size="sm"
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
                    className="mt-[4px]"
                  >
                    <Archive className="size-[15px]" />
                    <span>Arsipkan Data Siswa ke Periode Ini</span>
                  </Button>
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>NISN</TableHead>
                        <TableHead>Nama Anak</TableHead>
                        <TableHead>Jenis Kelamin</TableHead>
                        <TableHead>Kelas &amp; Guru Mengajar</TableHead>
                        <TableHead>Rekam Aktivitas</TableHead>
                        <TableHead>Status Rapor Arsip</TableHead>
                        <TableHead className="text-right">
                          Aksi Data Terdahulu
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedHistory.map((row) => (
                      <TableRow key={`${row.idPeriode}-${row.idAnak}`}>
                        <TableCell className="font-mono text-[13px] text-[#646464]">
                          {row.nomorInduk}
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold text-[#1E2235]">
                            {row.namaAnak}
                          </p>
                          <p className="text-[12px] text-[#6B7085]">
                            Ortu: {row.namaOrangTua}
                          </p>
                        </TableCell>
                        <TableCell className="text-[#1E2235] font-medium">
                          {normalizeJenisKelamin(row.jenisKelamin)}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-[#1E2235]">{row.kelas}</p>
                          <p className="text-[12px] text-[#6B7085]">
                            {row.waliKelas}
                          </p>
                        </TableCell>
                        <TableCell className="text-[13px] text-[#646464]">
                          {row.kegiatanCount} keg · {row.observasiCount} obs ·{" "}
                          {row.karyaCount} karya
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              row.statusRapor === "Disetujui"
                                ? "success"
                                : row.statusRapor === "Diajukan"
                                  ? "secondary"
                                  : "muted"
                            }
                            className="rounded-[8px] px-[10px] py-1"
                          >
                            {row.statusRapor}
                          </Badge>
                          {row.tanggalDisetujui ? (
                            <p className="text-[11px] text-[#6B7085] mt-[2px]">
                              {row.tanggalDisetujui}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-[6px]">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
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
                              className="h-[30px] px-2.5 text-[12px] border border-[#4E61F6]/30"
                            >
                              <ImageIcon className="size-[13px]" />
                              <span>Karya ({row.karyaCount})</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setDetailHistoryRow(row)}
                              title="Lihat detail rekam jejak semester"
                              className="h-[30px] px-2.5 text-[12px]"
                            >
                              <Eye className="size-[13px]" />
                              <span>Detail</span>
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              asChild
                              className="h-[30px] px-2.5 text-[12px] border border-[#4E61F6]/30"
                            >
                              <Link
                                href={`/rapor/${row.idAnak}/pdf?from=operator&periode=${row.idPeriode}`}
                                title="Pratinjau & Cetak PDF Semester Ini"
                              >
                                <FileText className="size-[13px]" />
                                <span>PDF</span>
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditHistoryModal(row)}
                              title="Ubah status/catatan arsip"
                              className="size-8 text-[#6B7085] hover:bg-[#EEF0FE] hover:text-[#4E61F6]"
                            >
                              <Pencil className="size-[14px]" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteHistoryTarget(row)}
                              title="Hapus arsip rapor pada semester ini"
                              className="size-8 text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F]"
                            >
                              <Trash2 className="size-[14px]" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <TablePaginationBar
                  totalItems={filteredHistory.length}
                  currentPage={safePageHistory}
                  pageSize={pageSizeHistory}
                  onPageChange={setPageHistory}
                  onPageSizeChange={setPageSizeHistory}
                  itemLabel="rekaman siswa"
                />
              </>
              )}
            </Card>
          </>
        )}
      </div>

      {/* Modal Detail Rekam Jejak Semester Terdahulu */}
      <Dialog
        open={Boolean(detailHistoryRow)}
        onOpenChange={(open) => {
          if (!open) setDetailHistoryRow(null);
        }}
      >
        <DialogContent className="sm:max-w-[620px]">
          <DialogHeader className="border-b border-[#E6E8EE] pb-[12px]">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[#4E61F6]">
              Arsip Semester {detailHistoryRow?.semester} ·{" "}
              {detailHistoryRow?.tahunAjaran}
            </p>
            <DialogTitle className="text-[19px]">
              {detailHistoryRow?.namaAnak} ({detailHistoryRow?.nomorInduk})
            </DialogTitle>
            <DialogDescription>
              {detailHistoryRow
                ? `${normalizeJenisKelamin(detailHistoryRow.jenisKelamin)} · ${detailHistoryRow.kelas} · Guru Mengajar: ${detailHistoryRow.waliKelas} · Status Rapor: `
                : ""}
              <strong>{detailHistoryRow?.statusRapor}</strong>
            </DialogDescription>
          </DialogHeader>

          {detailHistoryRow ? (
            <>
              <div className="grid grid-cols-3 gap-2 sm:gap-[10px]">
                {[
                  { label: "Kegiatan Diikuti", val: detailHistoryRow.kegiatanCount },
                  { label: "Catatan Observasi", val: detailHistoryRow.observasiCount },
                  { label: "Hasil Karya", val: detailHistoryRow.karyaCount },
                ].map((x) => (
                  <div
                    key={x.label}
                    className="rounded-[12px] bg-[#F7F8FA] border border-[#E6E8EE] p-2.5 sm:p-[12px] text-center"
                  >
                    <p className="text-[16px] sm:text-[18px] font-bold text-[#1E2235]">{x.val}</p>
                    <p className="text-[11px] sm:text-[12px] text-[#6B7085] leading-snug">{x.label}</p>
                  </div>
                ))}
              </div>

              {detailHistoryRow.catatanKepala ? (
                <Alert variant="warning" className="py-3 px-4">
                  <AlertDescription className="text-[13px] text-[#1E2235]">
                    <strong>Catatan Kepala PAUD / Arsip:</strong>{" "}
                    {detailHistoryRow.catatanKepala}
                  </AlertDescription>
                </Alert>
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
                        <Badge variant="secondary" className="rounded-[6px] px-2 py-0.5 text-[11px]">
                          {d.capaian}
                        </Badge>
                      </div>
                      <p className="text-[13px] leading-[20px] text-[#646464]">
                        {d.narasi}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <DialogFooter className="border-t border-[#E6E8EE] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => setDetailHistoryRow(null)}
                >
                  Tutup
                </Button>
                <Button size="default" asChild>
                  <Link
                    href={`/rapor/${detailHistoryRow.idAnak}/pdf?from=operator&periode=${detailHistoryRow.idPeriode}`}
                  >
                    <FileText className="size-[16px]" />
                    <span>Buka &amp; Cetak PDF Rapor</span>
                  </Link>
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Modal Ubah Status & Catatan Arsip Semester Terdahulu */}
      <Dialog
        open={Boolean(editingHistoryRow)}
        onOpenChange={(open) => {
          if (!open) setEditingHistoryRow(null);
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>
              Ubah Arsip Rapor · {editingHistoryRow?.namaAnak}
            </DialogTitle>
            <DialogDescription>
              Periode: Semester {editingHistoryRow?.semester} ·{" "}
              {editingHistoryRow?.tahunAjaran}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveHistoryEdit} className="flex flex-col gap-[14px]">
            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Status Dokumen Rapor Arsip
              </label>
              <NativeSelect
                value={histStatusDraft}
                onChange={(e) =>
                  setHistStatusDraft(
                    e.target.value as "draf" | "diajukan" | "disetujui"
                  )
                }
                className="h-[46px] text-[15px]"
              >
                <option value="disetujui">Disetujui Resmi</option>
                <option value="diajukan">Diajukan</option>
                <option value="draf">Draf</option>
              </NativeSelect>
            </div>

            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Catatan Arsip / Kepala PAUD (Opsional)
              </label>
              <Textarea
                rows={3}
                value={histCatatanDraft}
                onChange={(e) => setHistCatatanDraft(e.target.value)}
                placeholder="Contoh: Rapor fisik telah diserahkan kepada orang tua"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setEditingHistoryRow(null)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSavingHistEdit}>
                {isSavingHistEdit ? "Menyimpan..." : "Simpan Arsip"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Hapus Arsip Rapor pada Periode Terdahulu */}
      <Dialog
        open={Boolean(deleteHistoryTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteHistoryTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Hapus Arsip Rapor Periode Ini?</DialogTitle>
            <DialogDescription>
              Arsip rapor <strong>{deleteHistoryTarget?.namaAnak}</strong> pada
              Semester {deleteHistoryTarget?.semester} ({deleteHistoryTarget?.tahunAjaran})
              akan dihapus tanpa menghapus profil utama siswa.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setDeleteHistoryTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              onClick={handleConfirmDeleteHistory}
            >
              Ya, Hapus Arsip
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Catat / Arsipkan Periode Semester Terdahulu */}
      <Dialog open={showArchiveModal} onOpenChange={setShowArchiveModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              Catat / Arsipkan Riwayat Semester Terdahulu
            </DialogTitle>
            <DialogDescription>
              Gunakan fitur ini untuk merekam arsip rapor semester yang telah lewat
              ke database Supabase agar dapat difilter dan diunduh ke Excel kapan saja.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateArchivePeriode} className="flex flex-col gap-[14px]">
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
                <NativeSelect
                  value={archiveSemester}
                  onChange={(e) =>
                    setArchiveSemester(e.target.value as "1" | "2")
                  }
                  className="h-[46px] text-[15px]"
                >
                  <option value="1">Semester 1 (Ganjil)</option>
                  <option value="2">Semester 2 (Genap)</option>
                </NativeSelect>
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

            <div
              role="button"
              tabIndex={0}
              onClick={() => setArchiveCopyStudents((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setArchiveCopyStudents((v) => !v);
                }
              }}
              className="rounded-[12px] bg-[#F7F8FA] border border-[#E6E8EE] p-[12px] flex items-start gap-[10px] cursor-pointer"
            >
              <Checkbox
                checked={archiveCopyStudents}
                onCheckedChange={(val) => setArchiveCopyStudents(val === true)}
                onClick={(e) => e.stopPropagation()}
                className="mt-[2px]"
              />
              <span className="text-[13px] leading-[19px] text-[#1E2235]">
                Sertakan salinan arsip rapor untuk siswa terdaftar ke periode ini
                (menggunakan templat narasi kurikulum di database).
              </span>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowArchiveModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isCreatingArchive}>
                {isCreatingArchive ? "Menyimpan..." : "Simpan Arsip Semester"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah / Ubah Data Anak (Semester Aktif — Keterangan Diri Anak) */}
      <Dialog open={showFormModal} onOpenChange={setShowFormModal}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>
              {editingAnak ? "Ubah Data Anak" : "Tambah Data Anak"}
            </DialogTitle>
            <DialogDescription>
              Lengkapi keterangan diri anak didik dan data orang tua/wali sesuai format rapor.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitAnak} className="flex flex-col gap-[14px]">
            {formError ? (
              <Alert title="Data belum lengkap" description={formError} />
            ) : null}

            {/* Baris 1: NISN & Kelas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="NISN"
                placeholder="Contoh: 0192837465"
                value={nomorInduk}
                onChange={(e) => setNomorInduk(e.target.value)}
              />
              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Kelas
                </label>
                <NativeSelect
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  className="h-[48px] text-[15px]"
                >
                  {kelasOptions.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {/* Baris 2: Nama Lengkap & Nama Panggilan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Nama Lengkap Anak"
                placeholder="Contoh: Salsabilla Khalifa Faunie"
                value={namaAnak}
                onChange={(e) => setNamaAnak(e.target.value)}
              />
              <Input
                label="Nama Panggilan"
                placeholder="Contoh: Salsa"
                value={namaPanggilan}
                onChange={(e) => setNamaPanggilan(e.target.value)}
              />
            </div>

            {/* Baris 3: Tempat Lahir & Tanggal Lahir (Terpisah + Calendar Picker) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Tempat Lahir"
                placeholder="Contoh: Jakarta"
                value={tempatLahir}
                onChange={(e) => setTempatLahir(e.target.value)}
              />
              <Input
                label="Tanggal Lahir"
                type="date"
                max={maxBirthDate}
                value={tanggalLahir}
                onChange={(e) => setTanggalLahir(e.target.value)}
              />
            </div>

            {/* Baris 4: Jenis Kelamin, Agama & Anak ke */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-[12px]">
              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Jenis Kelamin
                </label>
                <NativeSelect
                  value={jenisKelamin}
                  onChange={(e) =>
                    setJenisKelamin(e.target.value as JenisKelaminLabel)
                  }
                  className="h-[48px] text-[15px]"
                >
                  <option value="Laki-Laki">Laki-Laki</option>
                  <option value="Perempuan">Perempuan</option>
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Agama
                </label>
                <NativeSelect
                  value={agama}
                  onChange={(e) => setAgama(e.target.value as AgamaOption)}
                  className="h-[48px] text-[15px]"
                >
                  {AGAMA_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <Input
                label="Anak ke"
                placeholder="Contoh: 1 (Satu)"
                value={anakKe}
                onChange={(e) => setAnakKe(e.target.value)}
              />
            </div>

            {/* Baris 5: Nama Orang Tua / Wali & No. Telepon */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Nama Orang Tua / Wali"
                placeholder="Contoh: Rendra Kurniawan / Retno Wulansari"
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

            {/* Baris 6: Pekerjaan Orang Tua / Wali (Ayah & Ibu) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Pekerjaan Ayah"
                placeholder="Contoh: Karyawan Swasta"
                value={pekerjaanAyah}
                onChange={(e) => setPekerjaanAyah(e.target.value)}
              />
              <Input
                label="Pekerjaan Ibu"
                placeholder="Contoh: Ibu Rumah Tangga"
                value={pekerjaanIbu}
                onChange={(e) => setPekerjaanIbu(e.target.value)}
              />
            </div>

            {/* Baris 7: Alamat Lengkap Orang Tua / Wali (Free Text Deskripsi) */}
            <div className="flex flex-col gap-[6px]">
              <label
                htmlFor="input-alamat-ortu"
                className="text-[15px] font-medium text-[#131927]"
              >
                Alamat Orang Tua / Wali
              </label>
              <p className="text-[12px] leading-[17px] text-[#4E61F6] bg-[#EEF0FE]/70 border border-[#DCE2FE] rounded-[10px] px-[10px] py-[7px]">
                Isi alamat orang tua/wali secara lengkap meliputi{" "}
                <strong>Jalan, RT/RW, Kelurahan, Kecamatan, Kabupaten/Kota, dan Provinsi</strong>.
              </p>
              <Textarea
                id="input-alamat-ortu"
                rows={3}
                placeholder="Contoh: Jl. Jati V D No. 1 RT 007/006, Kel. Sungai Bambu, Kec. Tanjung Priok, Kota Administrasi Jakarta Utara, DKI Jakarta"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowFormModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Simpan Data"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Impor Excel (.xlsx / .csv) + Unduh Template */}
      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <div className="flex items-start justify-between gap-[12px] pr-4">
              <div className="flex flex-col gap-1">
                <DialogTitle>Impor Data Anak dari Excel</DialogTitle>
                <DialogDescription>
                  Unduh template resmi, isi di Microsoft Excel / Google Sheets, lalu
                  unggah kembali ke sini.
                </DialogDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadAnakExcelTemplate()}
                className="shrink-0 border-[#2B8A44] bg-[#E7F6EE] text-[#2B8A44] hover:bg-[#D5F0E0] text-[12px]"
              >
                <Download className="size-[14px]" />
                <span>Unduh Template .xlsx</span>
              </Button>
            </div>
          </DialogHeader>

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
              Kolom: NISN, Nama_Lengkap_Anak, Nama_Panggilan, Kelas, Jenis_Kelamin,
              Tempat_Lahir, Tanggal_Lahir, Agama, Anak_Ke, Nama_Orang_Tua,
              No_Telepon_Orang_Tua, Pekerjaan_Ayah, Pekerjaan_Ibu, Alamat_Lengkap_Orang_Tua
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
                      <Badge variant="destructive" className="rounded-[6px] text-[11px]">
                        {row.duplicateReason}
                      </Badge>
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

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setShowImportModal(false)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              size="default"
              disabled={isImporting || validImportRows.length === 0}
              onClick={handleProcessImport}
            >
              {isImporting
                ? "Menyimpan ke Database..."
                : `Proses Impor (${validImportRows.length} Valid)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Anak (Semester Aktif) */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Hapus data {deleteTarget?.namaAnak}?</DialogTitle>
            <DialogDescription>
              Data yang sudah dihapus dari database tidak dapat dikembalikan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setDeleteTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              onClick={handleDelete}
            >
              Ya, Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Panel Slide-Over Detail Biodata Lengkap Anak (Reusable) */}
      <DetailBiodataAnakSheet
        role="operator"
        anak={
          detailAnak
            ? {
                id: detailAnak.id,
                namaLengkap: detailAnak.namaAnak,
                namaPanggilan: detailAnak.namaPanggilan,
                nisn: detailAnak.nomorInduk,
                kelas: detailAnak.kelas,
                jenisKelamin: detailAnak.jenisKelamin,
                tempatLahir: detailAnak.tempatLahir,
                tanggalLahir: detailAnak.tanggalLahir,
                agama: detailAnak.agama,
                anakKe: detailAnak.anakKe,
                namaOrangTua: detailAnak.namaOrangTua,
                noTeleponOrtu: detailAnak.noTeleponOrtu,
                pekerjaanAyah: detailAnak.pekerjaanAyah,
                pekerjaanIbu: detailAnak.pekerjaanIbu,
                alamat: detailAnak.alamat,
              }
            : null
        }
        onClose={() => setDetailAnak(null)}
        onEdit={() => {
          if (!detailAnak) return;
          const target = detailAnak;
          setDetailAnak(null);
          openEditModal(target);
        }}
      />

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
