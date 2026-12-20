"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Info,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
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
import { generateStrongInitialPassword } from "@/lib/utils/passwordGenerator";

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
  const [passwordGuru, setPasswordGuru] = useState(() =>
    generateStrongInitialPassword()
  );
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
    setPasswordGuru(generateStrongInitialPassword());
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

    if (!namaGuru.trim()) {
      setGuruError("Nama lengkap guru wajib diisi.");
      return;
    }

    if (!editingGuru && passwordGuru.trim().length < 8) {
      setGuruError("Kata sandi awal minimal 8 karakter (huruf dan angka).");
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
          <Button size="sm" onClick={openAddGuru}>
            <Plus className="size-[16px]" />
            <span>Tambah Guru</span>
          </Button>
        ) : (
          <Button size="sm" onClick={openAddKelas}>
            <Plus className="size-[16px]" />
            <span>Tambah Kelas</span>
          </Button>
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

        <div className="flex flex-wrap items-center justify-between gap-[12px]">
          <div className="inline-flex gap-[8px]">
            <Button
              type="button"
              variant={tab === "guru" ? "default" : "outline"}
              size="default"
              onClick={() => {
                setActionAlert(null);
                setTab("guru");
              }}
              className={tab !== "guru" ? "text-[#646464]" : ""}
            >
              Data Guru ({guruList.length})
            </Button>
            <Button
              type="button"
              variant={tab === "kelas" ? "default" : "outline"}
              size="default"
              onClick={() => {
                setActionAlert(null);
                setTab("kelas");
              }}
              className={tab !== "kelas" ? "text-[#646464]" : ""}
            >
              Kelas ({kelasList.length})
            </Button>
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
          <Card className="p-0 gap-0 overflow-hidden">
            {guruList.length === 0 ? (
              <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada data guru terdaftar di database. Klik &ldquo;Tambah Guru&rdquo; di kanan atas.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Guru</TableHead>
                    <TableHead>No. UKG &amp; No. Telepon</TableHead>
                    <TableHead>Guru Mengajar (Kelas)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {guruList.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell>
                        <p className="font-semibold text-[#1E2235]">{g.nama}</p>
                        <p className="text-[12px] text-[#6B7085]">Login pakai Nama Lengkap</p>
                      </TableCell>
                      <TableCell className="text-[#646464]">
                        <div>{g.nip}</div>
                        {g.noTelepon && g.noTelepon !== "-" ? (
                          <div className="text-[12px] text-[#6B7085]">
                            {g.noTelepon}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {g.kelasNames.length === 0 ? (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            onClick={() => openEditGuru(g)}
                            className="h-auto p-0 text-[13px] font-medium text-[#6B7085] hover:text-[#4E61F6]"
                          >
                            Belum ditentukan · Atur →
                          </Button>
                        ) : (
                          <div className="flex flex-wrap items-center gap-[6px]">
                            {g.kelasNames.map((namaKls) => (
                              <Badge
                                key={namaKls}
                                variant="secondary"
                                className="rounded-[8px] px-[10px] py-1"
                              >
                                {namaKls}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={g.statusAktif ? "success" : "destructive"}
                          className="rounded-[8px] px-[10px] py-1"
                        >
                          {g.statusAktif ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-[4px]">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditGuru(g)}
                            aria-label={`Ubah ${g.nama}`}
                            title="Ubah profil & kelas mengajar guru"
                            className="size-8 text-[#6B7085] hover:bg-[#EEF0FE] hover:text-[#4E61F6]"
                          >
                            <Pencil className="size-[15px]" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteGuruTarget(g)}
                            aria-label={`Hapus ${g.nama}`}
                            title="Hapus data guru"
                            className="size-8 text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F]"
                          >
                            <Trash2 className="size-[16px]" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        ) : (
          <div className="flex flex-col gap-[14px]">
            {kelasList.length === 0 ? (
              <Card className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada kelas terdaftar. Klik &ldquo;Tambah Kelas&rdquo; di kanan atas.
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px]">
                {kelasList.map((k) => (
                  <Card
                    key={k.id}
                    className="p-4 sm:p-[20px] flex-col sm:flex-row items-start justify-between gap-[12px] hover:border-[#4E61F6]/40 transition-colors"
                  >
                    <div className="flex flex-col gap-[8px] min-w-0">
                      <div className="flex flex-wrap items-center gap-[8px]">
                        <p className="text-[16px] font-semibold text-[#1E2235]">
                          {k.namaKelas}
                        </p>
                        <Badge
                          variant="outline"
                          className="rounded-[6px] bg-[#F7F8FA] text-[11px] text-[#646464]"
                        >
                          {k.tahunAjaran}
                        </Badge>
                        <span className="text-[12px] font-medium text-[#6B7085]">
                          · {k.jumlahAnak} anak
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-[6px] text-[13px] text-[#6B7085]">
                        <span>Guru mengajar:</span>
                        {k.guruNames.length === 0 ? (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            onClick={() => openEditKelas(k)}
                            className="h-auto p-0 font-medium text-[#6B7085] hover:text-[#4E61F6]"
                          >
                            Belum ditentukan · Pilih guru →
                          </Button>
                        ) : (
                          k.guruNames.map((namaGuruItem) => (
                            <Badge
                              key={namaGuruItem}
                              variant="secondary"
                              className="rounded-[7px] px-[9px] py-0.5"
                            >
                              {namaGuruItem}
                            </Badge>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-[6px] shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditKelas(k)}
                        aria-label={`Ubah ${k.namaKelas}`}
                        title="Ubah kelas & guru mengajar"
                      >
                        <Pencil className="size-[14px]" />
                        <span>Ubah</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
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
                        className="size-9 text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F]"
                      >
                        <Trash2 className="size-[16px]" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Tambah / Ubah Guru */}
      <Dialog open={showGuruModal} onOpenChange={setShowGuruModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingGuru ? "Ubah Profil & Kelas Mengajar Guru" : "Tambah Guru Baru"}
            </DialogTitle>
            <DialogDescription>
              Lengkapi data profil guru dan pilih kelas tempat guru mengajar.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGuru} className="flex flex-col gap-[14px]">
            {guruError ? (
              <Alert title="Tidak dapat menyimpan guru" description={guruError} />
            ) : null}

            <Input
              label="Nama Lengkap Guru"
              placeholder="Contoh: Bu Marsuli"
              value={namaGuru}
              onChange={(e) => setNamaGuru(e.target.value)}
            />

            {!editingGuru ? (
              <Input
                label="Kata Sandi Awal"
                type="text"
                placeholder="Min. 6 karakter (untuk login dengan Nama Lengkap)"
                value={passwordGuru}
                onChange={(e) => setPasswordGuru(e.target.value)}
              />
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="No. UKG (Opsional)"
                placeholder="Contoh: 201502..."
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
                <NativeSelect
                  value={statusAktifGuru ? "aktif" : "nonaktif"}
                  onChange={(e) => setStatusAktifGuru(e.target.value === "aktif")}
                  className="h-[46px] text-[15px]"
                >
                  <option value="aktif">Aktif (Dapat masuk ke PWA Guru)</option>
                  <option value="nonaktif">Nonaktif (Akses ditangguhkan)</option>
                </NativeSelect>
              </div>
            ) : null}

            {/* Pilihan Kelas yang Diajar */}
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
                      <div
                        key={kls.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleKelasForGuru(kls.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleKelasForGuru(kls.id);
                          }
                        }}
                        className={`rounded-[12px] border px-[12px] py-[10px] flex items-center gap-[10px] text-left transition-colors cursor-pointer ${
                          checked
                            ? "border-[#4E61F6] bg-[#EEF0FE]/45"
                            : "border-[#E6E8EE] bg-white hover:bg-[#F7F8FA]"
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleKelasForGuru(kls.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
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
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowGuruModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSavingGuru}>
                {isSavingGuru ? "Menyimpan..." : "Simpan Guru"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Guru */}
      <Dialog
        open={Boolean(deleteGuruTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteGuruTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Hapus Data Guru?</DialogTitle>
            <DialogDescription>
              Profil <strong>{deleteGuruTarget?.nama}</strong> akan dihapus dari daftar
              guru
              {deleteGuruTarget && deleteGuruTarget.kelas !== "Belum ditentukan"
                ? ` dan dilepas dari penugasan mengajar pada ${deleteGuruTarget.kelas}`
                : ""}
              . Riwayat kegiatan atau catatan anak tetap diamankan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setDeleteGuruTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              disabled={isDeletingGuru}
              onClick={handleConfirmDeleteGuru}
            >
              {isDeletingGuru ? "Menghapus..." : "Ya, Hapus Guru"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah / Ubah Kelas (Multi-Select Guru Mengajar) */}
      <Dialog open={showKelasModal} onOpenChange={setShowKelasModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingKelas ? `Ubah ${editingKelas.namaKelas}` : "Tambah Kelas Baru"}
            </DialogTitle>
            <DialogDescription>
              Atur nama kelas, tahun ajaran, dan guru yang mengajar di kelas ini.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveKelas} className="flex flex-col gap-[14px]">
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
                <Badge variant="secondary" className="gap-1">
                  <Users className="size-[13px]" />
                  {selectedGuruIdsForKelas.length} dipilih
                </Badge>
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
                        <div
                          key={g.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleGuruForKelas(g.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleGuruForKelas(g.id);
                            }
                          }}
                          className={`rounded-[12px] border px-[12px] py-[10px] flex items-center gap-[10px] text-left transition-colors cursor-pointer ${
                            checked
                              ? "border-[#4E61F6] bg-[#EEF0FE]/45"
                              : "border-[#E6E8EE] bg-white hover:bg-[#F7F8FA]"
                          }`}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleGuruForKelas(g.id)}
                            onClick={(e) => e.stopPropagation()}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold text-[#1E2235]">
                              {g.nama}
                            </p>
                            <p className="text-[12px] text-[#6B7085] truncate">
                              {g.nip && g.nip !== "-" ? `No. UKG: ${g.nip}` : "Guru PAUD"}
                              {kelasLain.length > 0
                                ? ` · Mengajar juga di: ${kelasLain.join(", ")}`
                                : ""}
                            </p>
                          </div>
                        </div>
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

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowKelasModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSavingKelas}>
                {isSavingKelas ? "Menyimpan..." : "Simpan Kelas"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Kelas */}
      <Dialog
        open={Boolean(deleteKelasTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteKelasTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Hapus {deleteKelasTarget?.namaKelas}?</DialogTitle>
            <DialogDescription>
              Kelas <strong>{deleteKelasTarget?.namaKelas}</strong> (
              {deleteKelasTarget?.tahunAjaran}) tidak berisi siswa dan akan dihapus
              permanen dari database.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setDeleteKelasTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              disabled={isDeletingKelas}
              onClick={handleConfirmDeleteKelas}
            >
              {isDeletingKelas ? "Menghapus..." : "Ya, Hapus Kelas"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DesktopShell>
  );
}
