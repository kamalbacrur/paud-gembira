"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Info,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { GuruCmsItem, KelasCmsItem } from "@/lib/data/cmsStore";
import {
  checkGuruKelasTableStatus,
  createGuruInSupabase,
  createKelasInSupabase,
  deleteGuruInSupabase,
  deleteKelasInSupabase,
  fetchGuruCmsFromSupabase,
  fetchKelasCmsFromSupabase,
  updateGuruInSupabase,
  updateKelasInSupabase,
} from "@/lib/supabase/syncService";

export default function OperatorGuruKelasPage() {
  const [tab, setTab] = useState<"guru" | "kelas">("guru");
  const [guruList, setGuruList] = useState<GuruCmsItem[]>([]);
  const [kelasList, setKelasList] = useState<KelasCmsItem[]>([]);
  const [isTableMigrated, setIsTableMigrated] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionAlert, setActionAlert] = useState<string | null>(null);

  // Modal Tambah / Ubah Guru
  const [showGuruModal, setShowGuruModal] = useState(false);
  const [editingGuru, setEditingGuru] = useState<GuruCmsItem | null>(null);
  const [namaGuru, setNamaGuru] = useState("");
  const [emailGuru, setEmailGuru] = useState("");
  const [passwordGuru, setPasswordGuru] = useState("paud123");
  const [nipGuru, setNipGuru] = useState("");
  const [noTelpGuru, setNoTelpGuru] = useState("");
  const [statusAktifGuru, setStatusAktifGuru] = useState(true);
  const [selectedKelasIdsForGuru, setSelectedKelasIdsForGuru] = useState<
    number[]
  >([]);
  const [guruError, setGuruError] = useState("");
  const [isSavingGuru, setIsSavingGuru] = useState(false);

  // Modal Konfirmasi Hapus Guru
  const [deleteGuruTarget, setDeleteGuruTarget] =
    useState<GuruCmsItem | null>(null);
  const [isDeletingGuru, setIsDeletingGuru] = useState(false);

  // Modal Tambah / Ubah Kelas
  const [showKelasModal, setShowKelasModal] = useState(false);
  const [editingKelas, setEditingKelas] = useState<KelasCmsItem | null>(null);
  const [namaKelasForm, setNamaKelasForm] = useState("");
  const [tahunAjaranForm, setTahunAjaranForm] = useState("2026/2027");
  const [selectedGuruIdsForKelas, setSelectedGuruIdsForKelas] = useState<
    number[]
  >([]);
  const [kelasError, setKelasError] = useState("");
  const [isSavingKelas, setIsSavingKelas] = useState(false);

  // Modal Konfirmasi Hapus Kelas
  const [deleteKelasTarget, setDeleteKelasTarget] =
    useState<KelasCmsItem | null>(null);
  const [isDeletingKelas, setIsDeletingKelas] = useState(false);

  const reloadAll = async () => {
    const [g, k, migrated] = await Promise.all([
      fetchGuruCmsFromSupabase(),
      fetchKelasCmsFromSupabase(),
      checkGuruKelasTableStatus(),
    ]);
    setGuruList(g);
    setKelasList(k);
    setIsTableMigrated(migrated);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("pg-notifikasi-updated"));
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      reloadAll().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const toggleKelasForGuru = (idKelas: number) => {
    setSelectedKelasIdsForGuru((prev) =>
      prev.includes(idKelas)
        ? prev.filter((id) => id !== idKelas)
        : [...prev, idKelas]
    );
  };

  const toggleGuruForKelas = (idGuru: number) => {
    setSelectedGuruIdsForKelas((prev) =>
      prev.includes(idGuru)
        ? prev.filter((id) => id !== idGuru)
        : [...prev, idGuru]
    );
  };

  const openAddGuru = () => {
    setEditingGuru(null);
    setNamaGuru("");
    setEmailGuru("");
    setPasswordGuru("paud123");
    setNipGuru("");
    setNoTelpGuru("");
    setStatusAktifGuru(true);
    setSelectedKelasIdsForGuru([]);
    setGuruError("");
    setShowGuruModal(true);
  };

  const openEditGuru = (guru: GuruCmsItem) => {
    setEditingGuru(guru);
    setNamaGuru(guru.nama);
    setEmailGuru(guru.email);
    setNipGuru(guru.nip === "-" ? "" : guru.nip);
    setNoTelpGuru(guru.noTelepon === "-" ? "" : guru.noTelepon);
    setStatusAktifGuru(guru.statusAktif);
    setSelectedKelasIdsForGuru(guru.kelasIds ?? []);
    setGuruError("");
    setShowGuruModal(true);
  };

  const handleSaveGuru = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuruError("");
    setActionAlert(null);

    if (!namaGuru.trim() || (!editingGuru && !emailGuru.trim())) {
      setGuruError("Nama lengkap guru dan email wajib diisi.");
      return;
    }

    setIsSavingGuru(true);
    try {
      if (editingGuru) {
        const res = await updateGuruInSupabase(editingGuru.id, {
          nama: namaGuru.trim(),
          nip: nipGuru.trim(),
          noTelepon: noTelpGuru.trim(),
          statusAktif: statusAktifGuru,
          kelasIds: selectedKelasIdsForGuru,
        });
        if (!res.synced) {
          setGuruError(res.errorMessage ?? "Gagal memperbarui data guru.");
          return;
        }
        await reloadAll();
        setShowGuruModal(false);
        setBanner(
          `Profil & kelas mengajar "${namaGuru.trim()}" berhasil diperbarui dan disinkronkan.`
        );
      } else {
        const res = await createGuruInSupabase({
          nama: namaGuru.trim(),
          email: emailGuru.trim(),
          password: passwordGuru.trim(),
          nip: nipGuru.trim(),
          noTelepon: noTelpGuru.trim(),
          kelasIds: selectedKelasIdsForGuru,
        });
        if (!res.synced) {
          setGuruError(
            res.errorMessage ?? "Gagal menyimpan data guru ke Supabase."
          );
          return;
        }
        await reloadAll();
        setShowGuruModal(false);
        setBanner(
          `Data guru "${namaGuru.trim()}" & kelas mengajar berhasil didaftarkan ke Supabase.`
        );
      }
    } finally {
      setIsSavingGuru(false);
    }
  };

  const handleConfirmDeleteGuru = async () => {
    if (!deleteGuruTarget) return;
    setIsDeletingGuru(true);
    setActionAlert(null);
    try {
      const targetName = deleteGuruTarget.nama;
      const res = await deleteGuruInSupabase(deleteGuruTarget.id);
      setDeleteGuruTarget(null);
      if (!res.deleted) {
        setActionAlert(
          res.errorMessage ?? "Gagal menghapus data guru di database."
        );
        return;
      }
      await reloadAll();
      setBanner(`Data guru "${targetName}" berhasil dihapus dari database.`);
    } finally {
      setIsDeletingGuru(false);
    }
  };

  const openAddKelas = () => {
    setEditingKelas(null);
    setNamaKelasForm("");
    setTahunAjaranForm("2026/2027");
    setSelectedGuruIdsForKelas([]);
    setKelasError("");
    setShowKelasModal(true);
  };

  const openEditKelas = (k: KelasCmsItem) => {
    setEditingKelas(k);
    setNamaKelasForm(k.namaKelas);
    setTahunAjaranForm(k.tahunAjaran);
    setSelectedGuruIdsForKelas(
      k.guruIds && k.guruIds.length > 0
        ? k.guruIds
        : k.idGuru
          ? [k.idGuru]
          : []
    );
    setKelasError("");
    setShowKelasModal(true);
  };

  const handleSaveKelas = async (e: React.FormEvent) => {
    e.preventDefault();
    setKelasError("");
    setActionAlert(null);

    if (!namaKelasForm.trim()) {
      setKelasError("Nama kelas wajib diisi (contoh: Kelas A).");
      return;
    }

    setIsSavingKelas(true);
    try {
      if (editingKelas) {
        const res = await updateKelasInSupabase(editingKelas.id, {
          namaKelas: namaKelasForm.trim(),
          tahunAjaran: tahunAjaranForm.trim() || "2026/2027",
          guruIds: selectedGuruIdsForKelas,
        });
        if (!res.synced) {
          setKelasError(res.errorMessage ?? "Gagal memperbarui data kelas.");
          return;
        }
        await reloadAll();
        setShowKelasModal(false);
        setBanner(
          `Data "${namaKelasForm.trim()}" (${selectedGuruIdsForKelas.length} guru mengajar) berhasil diperbarui.`
        );
      } else {
        const res = await createKelasInSupabase({
          namaKelas: namaKelasForm.trim(),
          tahunAjaran: tahunAjaranForm.trim() || "2026/2027",
          guruIds: selectedGuruIdsForKelas,
        });
        if (!res.synced) {
          setKelasError(
            res.errorMessage ?? "Gagal menyimpan kelas ke Supabase."
          );
          return;
        }
        await reloadAll();
        setShowKelasModal(false);
        setBanner(
          `Kelas "${namaKelasForm.trim()}" berhasil dibuat di Supabase.`
        );
      }
    } finally {
      setIsSavingKelas(false);
    }
  };

  const handleConfirmDeleteKelas = async () => {
    if (!deleteKelasTarget) return;
    setIsDeletingKelas(true);
    setActionAlert(null);
    try {
      const targetName = deleteKelasTarget.namaKelas;
      const res = await deleteKelasInSupabase(deleteKelasTarget.id);
      setDeleteKelasTarget(null);
      if (!res.deleted) {
        setActionAlert(res.errorMessage ?? "Gagal menghapus kelas di database.");
        return;
      }
      await reloadAll();
      setBanner(`Kelas "${targetName}" berhasil dihapus dari database.`);
    } finally {
      setIsDeletingKelas(false);
    }
  };

  return (
    <DesktopShell
      role="operator"
      title="Data Guru & Manajemen Kelas"
      subtitle="Kelola profil guru serta atur guru mengajar per kelas (1 kelas dapat diajar oleh lebih dari 1 guru)."
      actions={
        tab === "guru" ? (
          <button
            type="button"
            onClick={openAddGuru}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Guru</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={openAddKelas}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Kelas</span>
          </button>
        )
      }
    >
      <div className="flex flex-col gap-[16px]">
        {!isTableMigrated ? (
          <Alert
            title="Aktifkan Tabel Multi-Guru di Supabase SQL Editor"
            description="Agar 1 kelas dapat menyimpan lebih dari 1 guru mengajar di database PostgreSQL, jalankan isi file supabase/migrate_guru_mengajar.sql sekali di Supabase SQL Editor."
          />
        ) : null}

        {actionAlert ? (
          <Alert title="Tindakan belum dapat diproses" description={actionAlert} />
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

        <div className="flex flex-wrap items-center justify-between gap-[12px]">
          <div className="inline-flex gap-[8px]">
            <button
              type="button"
              onClick={() => {
                setActionAlert(null);
                setTab("guru");
              }}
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
              onClick={() => {
                setActionAlert(null);
                setTab("kelas");
              }}
              className={`h-[40px] px-[16px] rounded-[12px] text-[14px] font-semibold cursor-pointer ${
                tab === "kelas"
                  ? "bg-[#4E61F6] text-white"
                  : "bg-white border border-[#E6E8EE] text-[#646464]"
              }`}
            >
              Kelas ({kelasList.length})
            </button>
          </div>

          <p className="text-[12px] text-[#6B7085] flex items-center gap-[6px]">
            <Info className="size-[14px] text-[#4E61F6] shrink-0" />
            <span>
              Satu kelas dapat diajar oleh <strong>lebih dari 1 guru</strong>.
              Perubahan di Data Guru maupun Kelas otomatis saling tersinkron.
            </span>
          </p>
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
                    <th className="py-[12px] px-[16px]">NIP &amp; No. Telepon</th>
                    <th className="py-[12px] px-[16px]">Guru Mengajar (Kelas)</th>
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
                      <td className="py-[14px] px-[16px] text-[#646464]">
                        <div>{g.nip}</div>
                        {g.noTelepon && g.noTelepon !== "-" ? (
                          <div className="text-[12px] text-[#6B7085]">
                            {g.noTelepon}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-[14px] px-[16px]">
                        {g.kelasNames.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => openEditGuru(g)}
                            className="text-[13px] font-medium text-[#6B7085] hover:text-[#4E61F6] hover:underline cursor-pointer"
                          >
                            Belum ditentukan · Atur →
                          </button>
                        ) : (
                          <div className="flex flex-wrap items-center gap-[6px]">
                            {g.kelasNames.map((namaKls) => (
                              <span
                                key={namaKls}
                                className="h-[26px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center"
                              >
                                {namaKls}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-[14px] px-[16px]">
                        <span
                          className={`h-[26px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
                            g.statusAktif
                              ? "bg-[#E7F6EE] text-[#2B8A44]"
                              : "bg-[#FDECEC] text-[#EE443F]"
                          }`}
                        >
                          {g.statusAktif ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="py-[14px] px-[20px] text-right">
                        <div className="inline-flex items-center justify-end gap-[6px]">
                          <button
                            type="button"
                            onClick={() => openEditGuru(g)}
                            aria-label={`Ubah ${g.nama}`}
                            title="Ubah profil & kelas mengajar guru"
                            className="p-[7px] rounded-[8px] text-[#6B7085] hover:bg-[#EEF0FE] hover:text-[#4E61F6] cursor-pointer"
                          >
                            <Pencil className="size-[15px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteGuruTarget(g)}
                            aria-label={`Hapus ${g.nama}`}
                            title="Hapus data guru"
                            className="p-[7px] rounded-[8px] text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F] cursor-pointer"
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
        ) : (
          <div className="flex flex-col gap-[14px]">
            {kelasList.length === 0 ? (
              <div className="bg-white border border-[#E6E8EE] rounded-[16px] py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada kelas terdaftar. Klik &ldquo;Tambah Kelas&rdquo; di kanan atas.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px]">
                {kelasList.map((k) => (
                  <div
                    key={k.id}
                    className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] flex items-start justify-between gap-[12px] hover:border-[#4E61F6]/40 transition-colors"
                  >
                    <div className="flex flex-col gap-[8px] min-w-0">
                      <div className="flex flex-wrap items-center gap-[8px]">
                        <p className="text-[16px] font-semibold text-[#1E2235]">
                          {k.namaKelas}
                        </p>
                        <span className="h-[22px] px-[8px] rounded-[6px] bg-[#F7F8FA] border border-[#E6E8EE] text-[11px] font-semibold text-[#646464] inline-flex items-center">
                          {k.tahunAjaran}
                        </span>
                        <span className="text-[12px] font-medium text-[#6B7085]">
                          · {k.jumlahAnak} anak
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-[6px] text-[13px] text-[#6B7085]">
                        <span>Guru mengajar:</span>
                        {k.guruNames.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => openEditKelas(k)}
                            className="font-medium text-[#6B7085] hover:text-[#4E61F6] hover:underline cursor-pointer"
                          >
                            Belum ditentukan · Pilih guru →
                          </button>
                        ) : (
                          k.guruNames.map((namaGuruItem) => (
                            <span
                              key={namaGuruItem}
                              className="h-[24px] px-[9px] rounded-[7px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center"
                            >
                              {namaGuruItem}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-[6px] shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditKelas(k)}
                        aria-label={`Ubah ${k.namaKelas}`}
                        title="Ubah kelas & guru mengajar"
                        className="h-[34px] px-[12px] rounded-[10px] border border-[#E6E8EE] text-[13px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center gap-[6px] cursor-pointer"
                      >
                        <Pencil className="size-[14px]" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (k.jumlahAnak > 0) {
                            setActionAlert(
                              `${k.namaKelas} masih berisi ${k.jumlahAnak} anak aktif. Pindahkan anak ke kelas lain di menu Data Anak sebelum menghapus kelas ini.`
                            );
                            return;
                          }
                          setDeleteKelasTarget(k);
                        }}
                        aria-label={`Hapus ${k.namaKelas}`}
                        title="Hapus kelas"
                        className="p-[8px] rounded-[10px] text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F] cursor-pointer"
                      >
                        <Trash2 className="size-[16px]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Tambah / Ubah Guru */}
      {showGuruModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowGuruModal(false)}
        >
          <form
            onSubmit={handleSaveGuru}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] max-h-[90dvh] overflow-y-auto bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              {editingGuru ? "Ubah Profil & Kelas Mengajar Guru" : "Tambah Guru Baru"}
            </h3>
            {guruError ? (
              <Alert title="Tidak dapat menyimpan guru" description={guruError} />
            ) : null}

            <Input
              label="Nama Lengkap Guru"
              placeholder="Contoh: Bu Marsuli"
              value={namaGuru}
              onChange={(e) => setNamaGuru(e.target.value)}
            />

            {editingGuru ? (
              <div className="flex flex-col gap-[6px]">
                <span className="text-[14px] font-medium text-[#131927]">
                  Email Login (Terhubung ke Akun Auth)
                </span>
                <div className="h-[44px] px-[12px] rounded-[12px] bg-[#F7F8FA] border border-[#E6E8EE] flex items-center text-[14px] text-[#6B7085]">
                  {emailGuru}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                <Input
                  label="Email Akun Guru"
                  type="email"
                  placeholder="marsuli@gmail.com"
                  value={emailGuru}
                  onChange={(e) => setEmailGuru(e.target.value)}
                />
                <Input
                  label="Kata Sandi Awal"
                  type="text"
                  placeholder="Min. 6 karakter"
                  value={passwordGuru}
                  onChange={(e) => setPasswordGuru(e.target.value)}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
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

            {editingGuru ? (
              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Status Akun Guru
                </label>
                <select
                  value={statusAktifGuru ? "aktif" : "nonaktif"}
                  onChange={(e) => setStatusAktifGuru(e.target.value === "aktif")}
                  className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  <option value="aktif">Aktif (Dapat masuk ke PWA Guru)</option>
                  <option value="nonaktif">Nonaktif (Akses ditangguhkan)</option>
                </select>
              </div>
            ) : null}

            {/* Pilihan Kelas yang Diajar (Menambahkan tanpa menghapus rekan guru sekelas) */}
            <div className="flex flex-col gap-[8px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Kelas yang Diajar (Dapat digabung bersama guru lain di kelas yang sama)
              </label>
              {kelasList.length === 0 ? (
                <p className="text-[13px] text-[#6B7085]">
                  Belum ada kelas dibuat. Tambahkan kelas di tab Kelas terlebih dahulu.
                </p>
              ) : (
                <div className="flex flex-col gap-[8px] max-h-[180px] overflow-y-auto">
                  {kelasList.map((kls) => {
                    const checked = selectedKelasIdsForGuru.includes(kls.id);
                    const rekanLain = kls.guruNames.filter(
                      (n) => !editingGuru || n !== editingGuru.nama
                    );
                    return (
                      <button
                        key={kls.id}
                        type="button"
                        onClick={() => toggleKelasForGuru(kls.id)}
                        className={`rounded-[12px] border px-[12px] py-[10px] flex items-center gap-[10px] text-left transition-colors cursor-pointer ${
                          checked
                            ? "border-[#4E61F6] bg-[#EEF0FE]/45"
                            : "border-[#E6E8EE] bg-white hover:bg-[#F7F8FA]"
                        }`}
                      >
                        <span
                          className={`size-[20px] rounded-[6px] flex items-center justify-center shrink-0 ${
                            checked
                              ? "bg-[#4E61F6] text-white"
                              : "border-[1.5px] border-[#D0D5DD]"
                          }`}
                        >
                          {checked ? (
                            <Check className="size-[13px] stroke-[2.5]" />
                          ) : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold text-[#1E2235]">
                            {kls.namaKelas}{" "}
                            <span className="font-normal text-[12px] text-[#6B7085]">
                              ({kls.tahunAjaran} · {kls.jumlahAnak} anak)
                            </span>
                          </p>
                          <p className="text-[12px] text-[#6B7085] truncate">
                            {rekanLain.length > 0
                              ? `Rekan mengajar saat ini: ${rekanLain.join(", ")}`
                              : "Belum ada guru lain di kelas ini"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowGuruModal(false)}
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

      {/* Modal Konfirmasi Hapus Guru */}
      {deleteGuruTarget ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setDeleteGuruTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Hapus Data Guru?
            </h3>
            <p className="text-[14px] leading-[21px] text-[#6B7085]">
              Profil <strong>{deleteGuruTarget.nama}</strong> akan dihapus dari daftar
              guru
              {deleteGuruTarget.kelas !== "Belum ditentukan"
                ? ` dan dilepas dari penugasan mengajar pada ${deleteGuruTarget.kelas}`
                : ""}
              . Riwayat kegiatan atau catatan anak tetap diamankan.
            </p>
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setDeleteGuruTarget(null)}
              >
                Batal
              </Button>
              <button
                type="button"
                disabled={isDeletingGuru}
                onClick={handleConfirmDeleteGuru}
                className="h-[44px] px-[18px] rounded-[12px] bg-[#EE443F] text-[14px] font-semibold text-white hover:bg-[#D63631] disabled:opacity-50 cursor-pointer"
              >
                {isDeletingGuru ? "Menghapus..." : "Ya, Hapus Guru"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Tambah / Ubah Kelas (Multi-Select Guru Mengajar) */}
      {showKelasModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowKelasModal(false)}
        >
          <form
            onSubmit={handleSaveKelas}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] max-h-[90dvh] overflow-y-auto bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              {editingKelas ? `Ubah ${editingKelas.namaKelas}` : "Tambah Kelas Baru"}
            </h3>
            {kelasError ? (
              <Alert title="Tidak dapat menyimpan kelas" description={kelasError} />
            ) : null}

            <Input
              label="Nama Kelas"
              placeholder="Contoh: Kelas A"
              value={namaKelasForm}
              onChange={(e) => setNamaKelasForm(e.target.value)}
            />

            <Input
              label="Tahun Ajaran"
              placeholder="2026/2027"
              value={tahunAjaranForm}
              onChange={(e) => setTahunAjaranForm(e.target.value)}
            />

            <div className="flex flex-col gap-[8px]">
              <div className="flex items-center justify-between gap-[8px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Guru Mengajar di Kelas Ini (Bisa Pilih &gt; 1 Guru)
                </label>
                <span className="inline-flex items-center gap-[4px] text-[12px] font-semibold text-[#4E61F6]">
                  <Users className="size-[14px]" />
                  {selectedGuruIdsForKelas.length} dipilih
                </span>
              </div>

              {guruList.length === 0 ? (
                <p className="text-[13px] text-[#6B7085]">
                  Belum ada data guru. Tambahkan guru di tab Data Guru terlebih dahulu.
                </p>
              ) : (
                <div className="flex flex-col gap-[8px] max-h-[220px] overflow-y-auto pr-[2px]">
                  {guruList
                    .filter(
                      (g) =>
                        g.statusAktif ||
                        selectedGuruIdsForKelas.includes(g.id)
                    )
                    .map((g) => {
                      const checked = selectedGuruIdsForKelas.includes(g.id);
                      const kelasLain = g.kelasNames.filter(
                        (kn) => kn !== editingKelas?.namaKelas
                      );
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => toggleGuruForKelas(g.id)}
                          className={`rounded-[12px] border px-[12px] py-[10px] flex items-center gap-[10px] text-left transition-colors cursor-pointer ${
                            checked
                              ? "border-[#4E61F6] bg-[#EEF0FE]/45"
                              : "border-[#E6E8EE] bg-white hover:bg-[#F7F8FA]"
                          }`}
                        >
                          <span
                            className={`size-[20px] rounded-[6px] flex items-center justify-center shrink-0 ${
                              checked
                                ? "bg-[#4E61F6] text-white"
                                : "border-[1.5px] border-[#D0D5DD]"
                            }`}
                          >
                            {checked ? (
                              <Check className="size-[13px] stroke-[2.5]" />
                            ) : null}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold text-[#1E2235]">
                              {g.nama}
                            </p>
                            <p className="text-[12px] text-[#6B7085] truncate">
                              {g.email}
                              {kelasLain.length > 0
                                ? ` · Mengajar juga di: ${kelasLain.join(", ")}`
                                : ""}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}

              <p className="text-[12px] text-[#6B7085]">
                Seluruh guru yang dicentang akan otomatis berbagi akses data anak,
                observasi, karya, dan penyusunan rapor kelas ini di PWA Guru,
                Kepala PAUD, serta Rapor PDF.
              </p>
            </div>

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowKelasModal(false)}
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

      {/* Modal Konfirmasi Hapus Kelas */}
      {deleteKelasTarget ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setDeleteKelasTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Hapus {deleteKelasTarget.namaKelas}?
            </h3>
            <p className="text-[14px] leading-[21px] text-[#6B7085]">
              Kelas <strong>{deleteKelasTarget.namaKelas}</strong> (
              {deleteKelasTarget.tahunAjaran}) tidak berisi siswa dan akan dihapus
              permanen dari database.
            </p>
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setDeleteKelasTarget(null)}
              >
                Batal
              </Button>
              <button
                type="button"
                disabled={isDeletingKelas}
                onClick={handleConfirmDeleteKelas}
                className="h-[44px] px-[18px] rounded-[12px] bg-[#EE443F] text-[14px] font-semibold text-white hover:bg-[#D63631] disabled:opacity-50 cursor-pointer"
              >
                {isDeletingKelas ? "Menghapus..." : "Ya, Hapus Kelas"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </DesktopShell>
  );
}
