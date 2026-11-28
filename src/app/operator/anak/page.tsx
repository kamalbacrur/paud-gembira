"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { INITIAL_ANAK_CMS, type AnakCmsItem } from "@/lib/data/cmsStore";
import {
  createAnakInSupabase,
  deleteAnakInSupabase,
  fetchAnakCmsFromSupabase,
} from "@/lib/supabase/syncService";

export default function OperatorDataAnakPage() {
  const [anakList, setAnakList] = useState<AnakCmsItem[]>(INITIAL_ANAK_CMS);
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AnakCmsItem | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  useEffect(() => {
    fetchAnakCmsFromSupabase()
      .then((rows) => {
        setAnakList(rows);
      })
      .catch(() => {});
  }, []);

  // Form Tambah Anak (8.3 & 8.5)
  const [nomorInduk, setNomorInduk] = useState("");
  const [namaAnak, setNamaAnak] = useState("");
  const [kelas, setKelas] = useState("Kelas A");
  const [namaOrangTua, setNamaOrangTua] = useState("");
  const [formError, setFormError] = useState("");

  const q = search.trim().toLowerCase();
  const filtered = anakList.filter((a) =>
    q
      ? a.namaAnak.toLowerCase().includes(q) || a.nomorInduk.includes(q)
      : true
  );

  const handleAddAnak = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!nomorInduk.trim() || !namaAnak.trim() || !namaOrangTua.trim()) {
      setFormError("Nomor induk, nama anak, dan nama orang tua wajib diisi.");
      return;
    }
    if (anakList.some((a) => a.nomorInduk === nomorInduk.trim())) {
      setFormError("NIK / Nomor induk sudah terdaftar.");
      return;
    }

    const dbRes = await createAnakInSupabase({
      nomorInduk: nomorInduk.trim(),
      namaAnak: namaAnak.trim(),
      kelas,
      jenisKelamin: "P",
      tanggalLahir: "2021-08-15",
      namaOrangTua: namaOrangTua.trim(),
      noTeleponOrtu: "0812-0000-1234",
    });

    const created: AnakCmsItem = {
      id: dbRes.id ?? Date.now(),
      nomorInduk: nomorInduk.trim(),
      namaAnak: namaAnak.trim(),
      kelas,
      jenisKelamin: "P",
      tanggalLahir: "2021-08-15",
      namaOrangTua: namaOrangTua.trim(),
      noTeleponOrtu: "0812-0000-1234",
      statusRapor: "Belum",
    };

    setAnakList((prev) => [created, ...prev]);
    setShowAddModal(false);
    setNomorInduk("");
    setNamaAnak("");
    setNamaOrangTua("");
    setBanner(
      dbRes.synced
        ? `Data anak "${created.namaAnak}" berhasil disimpan ke Supabase.`
        : `Data anak "${created.namaAnak}" berhasil disimpan (Mode Demo Lokal).`
    );
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const synced = await deleteAnakInSupabase(deleteTarget.id);
    setAnakList((prev) => prev.filter((a) => a.id !== deleteTarget.id));
    setBanner(
      synced
        ? `Data anak "${deleteTarget.namaAnak}" berhasil dihapus dari Supabase.`
        : `Data anak "${deleteTarget.namaAnak}" berhasil dihapus.`
    );
    setDeleteTarget(null);
  };

  // Layar 8.30 - 8.31 Unduh Rapor Satu Kelas (ZIP)
  const handleDownloadZip = async () => {
    setIsZipping(true);
    await new Promise((r) => setTimeout(r, 900));
    setIsZipping(false);
    setBanner("Arsip ZIP Rapor Kelas A (Semester 1) siap diunduh.");
  };

  return (
    <DesktopShell
      role="operator"
      title="Data Anak & Rapor"
      subtitle="Kelola biodata siswa, impor data dari Excel, dan unduh arsip rapor PDF."
      actions={
        <div className="flex items-center gap-[8px]">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="h-[38px] px-[12px] rounded-[10px] border border-[#E6E8EE] bg-white text-[13px] font-semibold text-[#1E2235] hover:bg-[#F7F8FA] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <FileSpreadsheet className="size-[15px] text-[#2B8A44]" />
            <span>Impor Excel</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={isZipping}
            className="h-[38px] px-[12px] rounded-[10px] border border-[#4E61F6] bg-white text-[13px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Download className="size-[15px]" />
            <span>{isZipping ? "Menyiapkan ZIP..." : "Unduh ZIP Kelas A"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Anak</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-[16px]">
        {banner ? (
          <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] px-[16px] py-[12px] flex items-center justify-between">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-[18px] text-[#2B8A44]" />
              <p className="text-[14px] font-semibold text-[#131927]">{banner}</p>
            </div>
            <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
              <X className="size-[16px] text-[#646464]" />
            </button>
          </div>
        ) : null}

        {/* Pencarian */}
        <div className="flex items-center gap-[10px] max-w-[380px] rounded-[12px] border border-[#E5E7EA] bg-white px-[14px] py-[10px]">
          <img src="/icons/search.svg" alt="" width={18} height={18} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama anak atau nomor induk..."
            className="flex-1 text-[14px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
          />
        </div>

        {/* Tabel Data Anak (8.2) */}
        <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
          {filtered.length === 0 ? (
            /* Layar 8.7 Pencarian tidak ditemukan */
            <div className="py-[56px] px-[24px] text-center flex flex-col items-center gap-[8px]">
              <p className="text-[16px] font-semibold text-[#1E2235]">
                {search.trim() ? "Data anak tidak ditemukan" : "Belum ada data anak terdaftar"}
              </p>
              <p className="text-[14px] text-[#6B7085]">
                {search.trim()
                  ? "Coba periksa ejaan atau cari dengan nomor induk."
                  : "Klik tombol \"Tambah Anak\" di kanan atas untuk mulai mendaftarkan siswa ke Supabase."}
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                  <th className="py-[12px] px-[20px]">No. Induk</th>
                  <th className="py-[12px] px-[16px]">Nama Anak</th>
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
                      {anak.kelas}
                    </td>
                    <td className="py-[14px] px-[16px] text-[#646464]">
                      {anak.namaOrangTua}
                    </td>
                    <td className="py-[14px] px-[16px]">
                      {anak.statusRapor === "Disetujui" ? (
                        <Link
                          href={`/rapor/${anak.id}/pdf`}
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
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(anak)}
                        aria-label={`Hapus ${anak.namaAnak}`}
                        className="p-[6px] text-[#6B7085] hover:text-[#EE443F] cursor-pointer"
                      >
                        <Trash2 className="size-[16px]" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {/* Modal 8.3 Tambah Data Anak */}
      {showAddModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddAnak}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">Tambah Data Anak</h3>
            {formError ? (
              <p className="rounded-[10px] bg-[#FDECEC] px-[12px] py-[8px] text-[13px] font-medium text-[#EE443F]">
                {formError}
              </p>
            ) : null}
            <Input
              label="Nomor Induk / NIK"
              placeholder="Contoh: 2026009"
              value={nomorInduk}
              onChange={(e) => setNomorInduk(e.target.value)}
            />
            <Input
              label="Nama Lengkap Anak"
              placeholder="Contoh: Zahra Aulia"
              value={namaAnak}
              onChange={(e) => setNamaAnak(e.target.value)}
            />
            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">Kelas</label>
              <select
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927]"
              >
                <option value="Kelas A">Kelas A</option>
                <option value="Kelas B">Kelas B</option>
                <option value="Kelas C">Kelas C</option>
              </select>
            </div>
            <Input
              label="Nama Orang Tua / Wali"
              placeholder="Contoh: Ibu Dewi"
              value={namaOrangTua}
              onChange={(e) => setNamaOrangTua(e.target.value)}
            />
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowAddModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false}>
                Simpan Data
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal 8.25 Impor Excel */}
      {showImportModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowImportModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Impor Data Anak dari Excel
            </h3>
            <p className="text-[14px] text-[#6B7085]">
              Unggah file `.xlsx` atau `.csv` sesuai templat PAUD Gembira. Sistem
              otomatis memvalidasi nomor induk ganda sebelum menyimpan.
            </p>
            <div className="rounded-[14px] border-[1.5px] border-dashed border-[#4E61F6]/40 bg-[#EEF0FE]/40 py-[28px] px-[16px] text-center">
              <FileSpreadsheet className="size-[32px] text-[#4E61F6] mx-auto mb-[8px]" />
              <p className="text-[14px] font-semibold text-[#1E2235]">
                Pilih file Excel (.xlsx / .csv)
              </p>
            </div>
            <div className="flex justify-end gap-[10px]">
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
                onClick={() => {
                  setShowImportModal(false);
                  setBanner("Simulasi impor Excel selesai: 4 baris valid siap diproses.");
                }}
              >
                Proses Impor
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal 8.6 Konfirmasi Hapus */}
      {deleteTarget ? (
        <div className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]">
          <div className="w-full max-w-[400px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[12px]">
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Hapus data {deleteTarget.namaAnak}?
            </h3>
            <p className="text-[14px] text-[#6B7085]">
              Data yang sudah dihapus tidak dapat dikembalikan. Pastikan anak sudah
              tidak aktif di kelas.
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
