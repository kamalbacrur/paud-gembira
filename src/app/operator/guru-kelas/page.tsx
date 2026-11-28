"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { GuruCmsItem, KelasCmsItem } from "@/lib/data/cmsStore";
import {
  createGuruInSupabase,
  deleteKelasInSupabase,
  fetchGuruCmsFromSupabase,
  fetchKelasCmsFromSupabase,
} from "@/lib/supabase/syncService";

export default function OperatorGuruKelasPage() {
  const [tab, setTab] = useState<"guru" | "kelas">("guru");
  const [guruList, setGuruList] = useState<GuruCmsItem[]>([]);
  const [kelasList, setKelasList] = useState<KelasCmsItem[]>([]);
  const [showAddGuru, setShowAddGuru] = useState(false);

  const [namaGuru, setNamaGuru] = useState("");
  const [emailGuru, setEmailGuru] = useState("");
  const [kelasGuru, setKelasGuru] = useState("Kelas A");
  const [guruError, setGuruError] = useState("");
  const [kelasAlert, setKelasAlert] = useState<string | null>(null);

  useEffect(() => {
    fetchGuruCmsFromSupabase().then(setGuruList).catch(() => {});
    fetchKelasCmsFromSupabase().then(setKelasList).catch(() => {});
  }, []);

  // Layar 8.11 & 8.12 Email guru sudah terdaftar
  const handleAddGuru = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuruError("");
    if (!namaGuru.trim() || !emailGuru.trim()) {
      setGuruError("Nama guru dan email wajib diisi.");
      return;
    }
    if (
      guruList.some(
        (g) => g.email.toLowerCase() === emailGuru.trim().toLowerCase()
      )
    ) {
      setGuruError("Email guru sudah terdaftar. Gunakan alamat email lain.");
      return;
    }

    const res = await createGuruInSupabase({
      nama: namaGuru.trim(),
      email: emailGuru.trim(),
    });

    if (!res.synced) {
      setGuruError(res.errorMessage ?? "Gagal menyimpan data guru ke Supabase.");
      return;
    }

    const freshGuru = await fetchGuruCmsFromSupabase();
    setGuruList(freshGuru);
    setNamaGuru("");
    setEmailGuru("");
    setShowAddGuru(false);
  };

  // Layar 8.14 Kelas masih berisi anak
  const handleDeleteKelas = async (k: KelasCmsItem) => {
    setKelasAlert(null);
    if (k.jumlahAnak > 0) {
      setKelasAlert(
        `${k.namaKelas} masih berisi ${k.jumlahAnak} anak. Pindahkan semua anak ke kelas lain sebelum menghapus kelas ini.`
      );
      return;
    }
    const ok = await deleteKelasInSupabase(k.id);
    if (ok) {
      setKelasList((prev) => prev.filter((item) => item.id !== k.id));
    }
  };

  return (
    <DesktopShell
      role="operator"
      title="Data Guru & Manajemen Kelas"
      subtitle="Kelola profil guru wali kelas dan rombongan belajar tahun ajaran aktif."
      actions={
        tab === "guru" ? (
          <button
            type="button"
            onClick={() => setShowAddGuru(true)}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Guru</span>
          </button>
        ) : null
      }
    >
      <div className="flex flex-col gap-[16px]">
        <div className="inline-flex gap-[8px]">
          <button
            type="button"
            onClick={() => setTab("guru")}
            className={`h-[40px] px-[16px] rounded-[12px] text-[14px] font-semibold cursor-pointer ${
              tab === "guru"
                ? "bg-[#4E61F6] text-white"
                : "bg-white border border-[#E6E8EE] text-[#646464]"
            }`}
          >
            Data Guru ({guruList.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("kelas")}
            className={`h-[40px] px-[16px] rounded-[12px] text-[14px] font-semibold cursor-pointer ${
              tab === "kelas"
                ? "bg-[#4E61F6] text-white"
                : "bg-white border border-[#E6E8EE] text-[#646464]"
            }`}
          >
            Kelas ({kelasList.length})
          </button>
        </div>

        {tab === "guru" ? (
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                  <th className="py-[12px] px-[20px]">Nama &amp; Email</th>
                  <th className="py-[12px] px-[16px]">NIP</th>
                  <th className="py-[12px] px-[16px]">Wali Kelas</th>
                  <th className="py-[12px] px-[20px]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                {guruList.map((g) => (
                  <tr key={g.id}>
                    <td className="py-[14px] px-[20px]">
                      <p className="font-semibold text-[#1E2235]">{g.nama}</p>
                      <p className="text-[12px] text-[#6B7085]">{g.email}</p>
                    </td>
                    <td className="py-[14px] px-[16px] text-[#646464]">{g.nip}</td>
                    <td className="py-[14px] px-[16px] font-medium text-[#1E2235]">
                      {g.kelas}
                    </td>
                    <td className="py-[14px] px-[20px]">
                      <span className="h-[26px] px-[10px] rounded-[8px] bg-[#E7F6EE] text-[#2B8A44] text-[12px] font-semibold inline-flex items-center">
                        Aktif
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <div className="flex flex-col gap-[14px]">
            {kelasAlert ? (
              <Alert title="Kelas masih berisi anak" description={kelasAlert} />
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px]">
              {kelasList.map((k) => (
                <div
                  key={k.id}
                  className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] flex items-center justify-between gap-[12px]"
                >
                  <div>
                    <p className="text-[16px] font-semibold text-[#1E2235]">
                      {k.namaKelas}
                    </p>
                    <p className="text-[13px] text-[#6B7085]">
                      Wali kelas: {k.waliKelas} · {k.jumlahAnak} anak
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteKelas(k)}
                    aria-label={`Hapus ${k.namaKelas}`}
                    className="p-[8px] rounded-[10px] text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F] cursor-pointer"
                  >
                    <Trash2 className="size-[16px]" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal 8.11 Tambah Guru */}
      {showAddGuru ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowAddGuru(false)}
        >
          <form
            onSubmit={handleAddGuru}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">Tambah Guru</h3>
            {guruError ? (
              <Alert title="Tidak dapat menyimpan guru" description={guruError} />
            ) : null}
            <Input
              label="Nama Lengkap Guru"
              placeholder="Contoh: Ibu Wati"
              value={namaGuru}
              onChange={(e) => setNamaGuru(e.target.value)}
            />
            <Input
              label="Email Sekolah"
              type="email"
              placeholder="nama@paudgembira.sch.id"
              value={emailGuru}
              onChange={(e) => setEmailGuru(e.target.value)}
            />
            <Input
              label="Wali Kelas"
              value={kelasGuru}
              onChange={(e) => setKelasGuru(e.target.value)}
            />
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowAddGuru(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false}>
                Simpan Guru
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </DesktopShell>
  );
}
