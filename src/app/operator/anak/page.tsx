"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { AnakCmsItem, KelasCmsItem } from "@/lib/data/cmsStore";
import { loadRaporList } from "@/lib/data/guruStore";
import {
  bulkCreateAnakInSupabase,
  createAnakInSupabase,
  deleteAnakInSupabase,
  fetchAnakCmsFromSupabase,
  fetchKelasCmsFromSupabase,
  hydrateGuruDataFromSupabase,
  updateAnakInSupabase,
} from "@/lib/supabase/syncService";
import {
  downloadAnakExcelTemplate,
  downloadRaporKelasZip,
  parseAnakSpreadsheet,
  type AnakImportRow,
} from "@/lib/utils/excelAndZip";
import { getWibIsoDate } from "@/lib/utils/wibDate";

export default function OperatorDataAnakPage() {
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const [anakList, setAnakList] = useState<AnakCmsItem[]>([]);
  const [kelasOptions, setKelasOptions] = useState<string[]>([
    "Kelas A",
    "Kelas B",
    "Kelas C",
  ]);
  const [selectedKelasFilter, setSelectedKelasFilter] = useState<string>("Semua");
  const [search, setSearch] = useState("");
  const [dbError, setDbError] = useState<string | null>(null);

  // Modal Tambah / Edit Anak
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingAnak, setEditingAnak] = useState<AnakCmsItem | null>(null);
  const [nomorInduk, setNomorInduk] = useState("");
  const [namaAnak, setNamaAnak] = useState("");
  const [kelas, setKelas] = useState("Kelas A");
  const [jenisKelamin, setJenisKelamin] = useState<"L" | "P">("L");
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

  // Modal Hapus & ZIP
  const [deleteTarget, setDeleteTarget] = useState<AnakCmsItem | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  const reloadData = async () => {
    const [anakRes, kelasRes] = await Promise.all([
      fetchAnakCmsFromSupabase(),
      fetchKelasCmsFromSupabase(),
      hydrateGuruDataFromSupabase(),
    ]);
    if (anakRes.errorMessage) {
      setDbError(anakRes.errorMessage);
    } else {
      setDbError(null);
      setAnakList(anakRes.rows);
    }
    if (kelasRes.length > 0) {
      setKelasOptions(kelasRes.map((k: KelasCmsItem) => k.namaKelas));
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
    setJenisKelamin("L");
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
    setJenisKelamin(anak.jenisKelamin);
    setTanggalLahir(anak.tanggalLahir);
    setNamaOrangTua(anak.namaOrangTua);
    setNoTeleponOrtu(anak.noTeleponOrtu === "-" ? "" : anak.noTeleponOrtu);
    setAlamat("");
    setFormError("");
    setShowFormModal(true);
  };

  const q = search.trim().toLowerCase();
  const filtered = anakList.filter((a) => {
    if (selectedKelasFilter !== "Semua" && a.kelas !== selectedKelasFilter) {
      return false;
    }
    return q
      ? a.namaAnak.toLowerCase().includes(q) || a.nomorInduk.toLowerCase().includes(q)
      : true;
  });

  const handleSubmitAnak = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!nomorInduk.trim() || !namaAnak.trim() || !namaOrangTua.trim() || !tanggalLahir) {
      setFormError("Nomor induk, nama anak, tanggal lahir, dan nama orang tua wajib diisi.");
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
        });
        if (!res.synced) {
          setFormError(res.errorMessage ?? "Gagal memperbarui data anak di Supabase.");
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
          setFormError(res.errorMessage ?? "Gagal menyimpan data anak ke Supabase.");
          return;
        }
        await reloadData();
        setShowFormModal(false);
        setBanner(`Data anak "${namaAnak.trim()}" berhasil disimpan ke database Supabase.`);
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

  const handlePickImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
          totalSkipped > 0 ? ` · ${totalSkipped} data duplikat otomatis ditolak` : ""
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

  return (
    <DesktopShell
      role="operator"
      title="Data Anak & Rapor"
      subtitle="Kelola biodata siswa, impor data dari template Excel, dan unduh arsip rapor ZIP."
      actions={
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
      }
    >
      <div className="flex flex-col gap-[16px]">
        {dbError ? (
          <Alert title="Perlu perhatian database" description={dbError} />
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

        {/* Baris Pencarian & Filter Kelas */}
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

        {/* Tabel Data Anak */}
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
                  <th className="py-[12px] px-[16px]">L/P · Tgl Lahir</th>
                  <th className="py-[12px] px-[16px]">Kelas</th>
                  <th className="py-[12px] px-[16px]">Orang Tua</th>
                  <th className="py-[12px] px-[16px]">Rapor</th>
                  <th className="py-[12px] px-[20px] text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                {filtered.map((anak) => (
                  <tr key={anak.id} className="hover:bg-[#F7F8FA]/60">
                    <td className="py-[14px] px-[20px] font-mono text-[13px] text-[#646464]">
                      {anak.nomorInduk}
                    </td>
                    <td className="py-[14px] px-[16px] font-semibold text-[#1E2235]">
                      {anak.namaAnak}
                    </td>
                    <td className="py-[14px] px-[16px] text-[#646464]">
                      {anak.jenisKelamin} · {anak.tanggalLahir}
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
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {/* Modal Tambah / Ubah Data Anak */}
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
                  onChange={(e) => setJenisKelamin(e.target.value as "L" | "P")}
                  className="h-[48px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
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

            {!editingAnak ? (
              <Input
                label="Alamat / Catatan Khusus (Opsional)"
                placeholder="Contoh: RW 06 RT 02"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
              />
            ) : null}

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
                Kolom: Nomor_Induk, Nama_Lengkap_Anak, Kelas, Jenis_Kelamin (L/P),
                Tanggal_Lahir, Nama_Orang_Tua, No_Telepon_Orang_Tua, Alamat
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
                          Valid · {row.kelas} ({row.jenisKelamin})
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

      {/* Modal Konfirmasi Hapus */}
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
    </DesktopShell>
  );
}
