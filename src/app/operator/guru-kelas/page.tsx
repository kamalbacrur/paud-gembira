"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Plus, Trash2, X } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { GuruCmsItem, KelasCmsItem } from "@/lib/data/cmsStore";
import {
  createGuruInSupabase,
  createKelasInSupabase,
  deleteGuruInSupabase,
  deleteKelasInSupabase,
  fetchGuruCmsFromSupabase,
  fetchKelasCmsFromSupabase,
} from "@/lib/supabase/syncService";

export default function OperatorGuruKelasPage() {
  const [tab, setTab] = useState<"guru" | "kelas">("guru");
  const [guruList, setGuruList] = useState<GuruCmsItem[]>([]);
  const [kelasList, setKelasList] = useState<KelasCmsItem[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  // Modal Tambah Guru
  const [showAddGuru, setShowAddGuru] = useState(false);
  const [namaGuru, setNamaGuru] = useState("");
  const [emailGuru, setEmailGuru] = useState("");
  const [nipGuru, setNipGuru] = useState("");
  const [noTelpGuru, setNoTelpGuru] = useState("");
  const [kelasGuru, setKelasGuru] = useState("Kelas A");
  const [guruError, setGuruError] = useState("");
  const [isSavingGuru, setIsSavingGuru] = useState(false);

  // Modal Tambah Kelas
  const [showAddKelas, setShowAddKelas] = useState(false);
  const [namaKelasBaru, setNamaKelasBaru] = useState("");
  const [tahunAjaranBaru, setTahunAjaranBaru] = useState("2026/2027");
  const [idGuruWali, setIdGuruWali] = useState<string>("");
  const [kelasError, setKelasError] = useState("");
  const [isSavingKelas, setIsSavingKelas] = useState(false);

  const [kelasAlert, setKelasAlert] = useState<string | null>(null);

  const reloadAll = async () => {
    const [g, k] = await Promise.all([
      fetchGuruCmsFromSupabase(),
      fetchKelasCmsFromSupabase(),
    ]);
    setGuruList(g);
    setKelasList(k);
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      reloadAll().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleAddGuru = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuruError("");
    if (!namaGuru.trim() || !emailGuru.trim()) {
      setGuruError("Nama guru dan email wajib diisi.");
      return;
    }

    const cleanNama = namaGuru.trim().toLowerCase();
    const cleanEmail = emailGuru.trim().toLowerCase();
    const cleanNip = nipGuru.trim().replace(/\s+/g, "");

    const dupEmail = guruList.find((g) => g.email.trim().toLowerCase() === cleanEmail);
    if (dupEmail) {
      setGuruError(`Email "${emailGuru.trim()}" sudah terdaftar pada ${dupEmail.nama}.`);
      return;
    }

    const dupNama = guruList.find((g) => g.nama.trim().toLowerCase() === cleanNama);
    if (dupNama) {
      setGuruError(`Guru dengan nama "${namaGuru.trim()}" sudah terdaftar.`);
      return;
    }

    if (cleanNip && cleanNip !== "-") {
      const dupNip = guruList.find(
        (g) => g.nip !== "-" && g.nip.replace(/\s+/g, "") === cleanNip
      );
      if (dupNip) {
        setGuruError(`NIP "${nipGuru.trim()}" sudah dipakai oleh ${dupNip.nama}.`);
        return;
      }
    }

    setIsSavingGuru(true);
    try {
      const res = await createGuruInSupabase({
        nama: namaGuru.trim(),
        email: emailGuru.trim(),
        nip: nipGuru.trim(),
        noTelepon: noTelpGuru.trim(),
        kelas: kelasGuru.trim(),
      });

      if (!res.synced) {
        setGuruError(res.errorMessage ?? "Gagal menyimpan data guru ke Supabase.");
        return;
      }

      await reloadAll();
      setNamaGuru("");
      setEmailGuru("");
      setNipGuru("");
      setNoTelpGuru("");
      setShowAddGuru(false);
      setBanner(`Data guru "${namaGuru.trim()}" berhasil disimpan ke Supabase.`);
    } finally {
      setIsSavingGuru(false);
    }
  };

  const handleDeleteGuru = async (guru: GuruCmsItem) => {
    const ok = await deleteGuruInSupabase(guru.id);
    if (ok) {
      await reloadAll();
      setBanner(`Data guru "${guru.nama}" berhasil dihapus.`);
    }
  };

  const handleAddKelas = async (e: React.FormEvent) => {
    e.preventDefault();
    setKelasError("");
    if (!namaKelasBaru.trim()) {
      setKelasError("Nama kelas wajib diisi (contoh: Kelas A).");
      return;
    }

    const cleanTahun = tahunAjaranBaru.trim() || "2026/2027";
    const dupKelas = kelasList.find(
      (k) =>
        k.namaKelas.trim().toLowerCase() === namaKelasBaru.trim().toLowerCase() &&
        k.tahunAjaran === cleanTahun
    );
    if (dupKelas) {
      setKelasError(
        `Kelas "${dupKelas.namaKelas}" pada tahun ajaran ${cleanTahun} sudah terdaftar.`
      );
      return;
    }

    setIsSavingKelas(true);
    try {
      const res = await createKelasInSupabase({
        namaKelas: namaKelasBaru.trim(),
        tahunAjaran: tahunAjaranBaru.trim() || "2026/2027",
        idGuru: idGuruWali ? Number(idGuruWali) : null,
      });

      if (!res.synced) {
        setKelasError(res.errorMessage ?? "Gagal menyimpan kelas ke Supabase.");
        return;
      }

      await reloadAll();
      setNamaKelasBaru("");
      setIdGuruWali("");
      setShowAddKelas(false);
      setBanner(`Kelas "${namaKelasBaru.trim()}" berhasil dibuat di Supabase.`);
    } finally {
      setIsSavingKelas(false);
    }
  };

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
      await reloadAll();
      setBanner(`Kelas "${k.namaKelas}" berhasil dihapus.`);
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
            onClick={() => {
              setGuruError("");
              setShowAddGuru(true);
            }}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Guru</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setKelasError("");
              setShowAddKelas(true);
            }}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Kelas</span>
          </button>
        )
      }
    >
      <div className="flex flex-col gap-[16px]">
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
            {guruList.length === 0 ? (
              <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada data guru terdaftar di database. Klik &ldquo;Tambah Guru&rdquo; di kanan atas.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                    <th className="py-[12px] px-[20px]">Nama &amp; Email</th>
                    <th className="py-[12px] px-[16px]">NIP</th>
                    <th className="py-[12px] px-[16px]">Wali Kelas</th>
                    <th className="py-[12px] px-[16px]">Status</th>
                    <th className="py-[12px] px-[20px] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                  {guruList.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F7F8FA]/60">
                      <td className="py-[14px] px-[20px]">
                        <p className="font-semibold text-[#1E2235]">{g.nama}</p>
                        <p className="text-[12px] text-[#6B7085]">{g.email}</p>
                      </td>
                      <td className="py-[14px] px-[16px] text-[#646464]">{g.nip}</td>
                      <td className="py-[14px] px-[16px] font-medium text-[#1E2235]">
                        {g.kelas}
                      </td>
                      <td className="py-[14px] px-[16px]">
                        <span className="h-[26px] px-[10px] rounded-[8px] bg-[#E7F6EE] text-[#2B8A44] text-[12px] font-semibold inline-flex items-center">
                          Aktif
                        </span>
                      </td>
                      <td className="py-[14px] px-[20px] text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteGuru(g)}
                          aria-label={`Hapus ${g.nama}`}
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
        ) : (
          <div className="flex flex-col gap-[14px]">
            {kelasAlert ? (
              <Alert title="Kelas masih berisi anak" description={kelasAlert} />
            ) : null}

            {kelasList.length === 0 ? (
              <div className="bg-white border border-[#E6E8EE] rounded-[16px] py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada kelas terdaftar. Klik &ldquo;Tambah Kelas&rdquo; di kanan atas.
              </div>
            ) : (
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
                        Wali kelas: {k.waliKelas} · {k.jumlahAnak} anak · {k.tahunAjaran}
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
            )}
          </div>
        )}
      </div>

      {/* Modal Tambah Guru */}
      {showAddGuru ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowAddGuru(false)}
        >
          <form
            onSubmit={handleAddGuru}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">Tambah Guru</h3>
            {guruError ? (
              <Alert title="Tidak dapat menyimpan guru" description={guruError} />
            ) : null}
            <Input
              label="Nama Lengkap Guru"
              placeholder="Contoh: Bu Marsuli"
              value={namaGuru}
              onChange={(e) => setNamaGuru(e.target.value)}
            />
            <Input
              label="Email Akun Guru"
              type="email"
              placeholder="marsuli@gmail.com"
              value={emailGuru}
              onChange={(e) => setEmailGuru(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-[12px]">
              <Input
                label="NIP (Opsional)"
                placeholder="19890101..."
                value={nipGuru}
                onChange={(e) => setNipGuru(e.target.value)}
              />
              <Input
                label="No. Telepon"
                placeholder="0812-..."
                value={noTelpGuru}
                onChange={(e) => setNoTelpGuru(e.target.value)}
              />
            </div>
            <Input
              label="Wali Kelas"
              placeholder="Contoh: Kelas A"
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
              <Button type="submit" fullWidth={false} disabled={isSavingGuru}>
                {isSavingGuru ? "Menyimpan..." : "Simpan Guru"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Tambah Kelas */}
      {showAddKelas ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowAddKelas(false)}
        >
          <form
            onSubmit={handleAddKelas}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">Tambah Kelas Baru</h3>
            {kelasError ? (
              <Alert title="Tidak dapat menyimpan kelas" description={kelasError} />
            ) : null}
            <Input
              label="Nama Kelas"
              placeholder="Contoh: Kelas A"
              value={namaKelasBaru}
              onChange={(e) => setNamaKelasBaru(e.target.value)}
            />
            <Input
              label="Tahun Ajaran"
              placeholder="2026/2027"
              value={tahunAjaranBaru}
              onChange={(e) => setTahunAjaranBaru(e.target.value)}
            />
            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Wali Kelas (Opsional)
              </label>
              <select
                value={idGuruWali}
                onChange={(e) => setIdGuruWali(e.target.value)}
                className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
              >
                <option value="">Belum ditentukan</option>
                {guruList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama} ({g.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowAddKelas(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isSavingKelas}>
                {isSavingKelas ? "Menyimpan..." : "Simpan Kelas"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </DesktopShell>
  );
}
