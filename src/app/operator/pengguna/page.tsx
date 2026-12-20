"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import type { KelasCmsItem, PenggunaCmsItem } from "@/lib/data/cmsStore";
import {
  createPenggunaInSupabase,
  deletePenggunaInSupabase,
  fetchKelasCmsFromSupabase,
  fetchPenggunaCmsFromSupabase,
  sendResetPasswordEmail,
  togglePenggunaStatusInSupabase,
  updatePenggunaInSupabase,
} from "@/lib/supabase/syncService";
import { generateStrongInitialPassword } from "@/lib/utils/passwordGenerator";

export default function OperatorPenggunaPage() {
  const [users, setUsers] = useState<PenggunaCmsItem[]>([]);
  const [kelasList, setKelasList] = useState<KelasCmsItem[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("Semua");
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal Tambah Akun Pengguna Baru
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPeran, setNewPeran] = useState<PenggunaCmsItem["peran"]>("guru");
  const [newNama, setNewNama] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [newPassword, setNewPassword] = useState(() =>
    generateStrongInitialPassword()
  );
  const [showNewPassword, setShowNewPassword] = useState(true);
  const [newNip, setNewNip] = useState("");
  const [newNoTelp, setNewNoTelp] = useState("");
  const [newKelasAwal, setNewKelasAwal] = useState("");
  const [addError, setAddError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Modal Ubah Akun Pengguna
  const [editingUser, setEditingUser] = useState<PenggunaCmsItem | null>(null);
  const [draftNama, setDraftNama] = useState("");
  const [draftUsername, setDraftUsername] = useState("");
  const [draftPeran, setDraftPeran] =
    useState<PenggunaCmsItem["peran"]>("guru");
  const [draftStatusAktif, setDraftStatusAktif] = useState(true);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Modal Konfirmasi Reset Sandi & Hapus Akun
  const [resetTarget, setResetTarget] = useState<PenggunaCmsItem | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PenggunaCmsItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const reloadAll = async () => {
    const [uRows, kRows] = await Promise.all([
      fetchPenggunaCmsFromSupabase(),
      fetchKelasCmsFromSupabase(),
    ]);
    setUsers(uRows);
    setKelasList(kRows);
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      reloadAll().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const openAddModal = () => {
    setNewPeran("guru");
    setNewNama("");
    setNewEmail("");
    setNewUsername("");
    setUsernameTouched(false);
    setNewPassword(generateStrongInitialPassword());
    setShowNewPassword(true);
    setNewNip("");
    setNewNoTelp("");
    setNewKelasAwal("");
    setAddError("");
    setShowAddModal(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    setErrorAlert(null);

    const isGuru = newPeran === "guru";
    if (!newNama.trim() || !newPassword.trim() || (!isGuru && (!newEmail.trim() || !newUsername.trim()))) {
      setAddError(
        isGuru
          ? "Nama lengkap guru dan kata sandi awal wajib diisi."
          : "Nama lengkap, email login, username, dan kata sandi awal wajib diisi."
      );
      return;
    }
    if (newPassword.trim().length < 8) {
      setAddError("Kata sandi awal minimal harus 8 karakter (huruf dan angka).");
      return;
    }

    setIsCreating(true);
    try {
      const res = await createPenggunaInSupabase({
        nama: newNama.trim(),
        email: isGuru ? undefined : newEmail.trim(),
        username: isGuru ? undefined : newUsername.trim(),
        password: newPassword.trim(),
        peran: newPeran,
        nip: isGuru ? newNip.trim() : undefined,
        noTelepon: isGuru ? newNoTelp.trim() : undefined,
        kelasAwal: isGuru ? newKelasAwal.trim() : undefined,
      });

      if (!res.synced) {
        setAddError(res.errorMessage ?? "Gagal mendaftarkan akun pengguna baru.");
        return;
      }

      await reloadAll();
      setShowAddModal(false);

      const roleText =
        newPeran === "guru"
          ? "Guru (otomatis disinkronkan ke Data Guru & Kepala PAUD)"
          : newPeran === "kepala_paud"
            ? "Kepala PAUD"
            : "Operator";

      setNotice(
        res.needsEmailConfirm
          ? `Akun "${newNama.trim()}" (${roleText}) berhasil dibuat. Karena Confirm Email aktif di Supabase Auth, minta pengguna memverifikasi email terlebih dahulu sebelum login.`
          : `Akun "${newNama.trim()}" (${roleText}) berhasil didaftarkan dan siap digunakan login.`
      );
    } finally {
      setIsCreating(false);
    }
  };

  const openEditModal = (u: PenggunaCmsItem) => {
    setEditingUser(u);
    setDraftNama(u.nama);
    setDraftUsername(u.username);
    setDraftPeran(u.peran);
    setDraftStatusAktif(u.statusAktif);
    setFormError("");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setFormError("");
    setErrorAlert(null);

    if (!draftNama.trim() || !draftUsername.trim()) {
      setFormError("Nama tampilan dan username wajib diisi.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await updatePenggunaInSupabase(editingUser.id, {
        nama: draftNama.trim(),
        username: draftUsername.trim(),
        peran: draftPeran,
        statusAktif: draftStatusAktif,
      });
      if (!res.synced) {
        setFormError(res.errorMessage ?? "Gagal memperbarui akun pengguna.");
        return;
      }
      await reloadAll();
      setEditingUser(null);
      setNotice(
        `Data akun "${draftNama.trim()}" berhasil diperbarui dan disinkronkan ke seluruh peran.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Layar 8.23 & 8.24 Operator terakhir tidak bisa dinonaktifkan
  const toggleActive = async (user: PenggunaCmsItem) => {
    setErrorAlert(null);
    setNotice(null);

    if (user.peran === "operator" && user.statusAktif) {
      const activeOperators = users.filter(
        (u) => u.peran === "operator" && u.statusAktif
      ).length;
      if (activeOperators <= 1) {
        setErrorAlert(
          "Operator aktif terakhir tidak bisa dinonaktifkan. Pastikan tersedia minimal 1 akun Operator aktif."
        );
        return;
      }
    }

    const nextStatus = !user.statusAktif;
    const ok = await togglePenggunaStatusInSupabase(user.id, nextStatus);
    if (ok) {
      await reloadAll();
      setNotice(
        `Akun ${user.nama} berhasil ${
          nextStatus
            ? "diaktifkan kembali"
            : "dinonaktifkan (pengguna tidak dapat masuk sampai diaktifkan kembali)"
        }.`
      );
    } else {
      setErrorAlert("Gagal memperbarui status akun di Supabase.");
    }
  };

  // Layar 8.22 Atur ulang kata sandi pengguna
  const handleConfirmResetPassword = async () => {
    if (!resetTarget) return;
    setIsSendingReset(true);
    setErrorAlert(null);
    setNotice(null);
    try {
      const targetEmail = resetTarget.email;
      const res = await sendResetPasswordEmail(targetEmail);
      setResetTarget(null);
      if (res.ok) {
        setNotice(
          `Tautan atur ulang kata sandi berhasil dikirim ke email ${targetEmail}.`
        );
      } else {
        setErrorAlert(
          `Belum dapat mengirim email reset ke ${targetEmail}: ${
            res.errorMessage ??
            "Periksa batas pengiriman email (rate limit) di Supabase Auth."
          }`
        );
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setErrorAlert(null);
    setNotice(null);
    try {
      const targetName = deleteTarget.nama;
      const res = await deletePenggunaInSupabase(deleteTarget.id);
      setDeleteTarget(null);
      if (!res.deleted) {
        setErrorAlert(res.errorMessage ?? "Gagal menghapus akun pengguna.");
        return;
      }
      await reloadAll();
      setNotice(`Akun pengguna "${targetName}" berhasil dihapus dari database.`);
    } finally {
      setIsDeleting(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "Semua" && u.peran !== roleFilter) return false;
    return q
      ? u.nama.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
      : true;
  });

  return (
    <DesktopShell
      role="operator"
      title="Akun & Hak Akses"
      subtitle="Kelola akses masuk, status aktif akun, dan kata sandi untuk Guru, Kepala PAUD, serta Operator."
      actions={
        <Button size="sm" onClick={openAddModal}>
          <Plus className="size-[16px]" />
          <span>Tambah Pengguna</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-[16px]">
        <Alert variant="info" className="py-3 px-4">
          <Info className="size-[17px]" />
          <AlertDescription className="text-[13px] text-[#1E2235]">
            Halaman ini khusus mengelola <strong>akses masuk &amp; status aktif akun</strong>. Untuk mengubah <strong>No. UKG</strong> atau <strong>penugasan kelas mengajar</strong> guru, buka menu{" "}
            <Link
              href="/operator/guru-kelas"
              className="font-semibold text-[#4E61F6] hover:underline"
            >
              Guru &amp; Kelas →
            </Link>
          </AlertDescription>
        </Alert>

        {errorAlert ? (
          <Alert title="Perhatian Akses Pengguna" description={errorAlert} />
        ) : null}

        {notice ? (
          <Alert variant="success" className="flex items-center justify-between py-3 px-4">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-[18px] text-[#1A7F4B] shrink-0" />
              <AlertDescription className="text-[14px] font-semibold text-[#131927]">
                {notice}
              </AlertDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setNotice(null)}
              className="size-7 text-[#646464] hover:text-[#131927]"
            >
              <X className="size-[16px]" />
            </Button>
          </Alert>
        ) : null}

        {/* Baris Pencarian & Filter Peran */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[12px]">
          <div className="w-full sm:max-w-[380px]">
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, atau username..."
              leftIcon={<Search className="size-[17px]" />}
            />
          </div>

          <div className="w-full sm:w-[220px]">
            <NativeSelect
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="Semua">Semua Peran ({users.length})</option>
              <option value="guru">
                Guru ({users.filter((u) => u.peran === "guru").length})
              </option>
              <option value="kepala_paud">
                Kepala PAUD ({users.filter((u) => u.peran === "kepala_paud").length})
              </option>
              <option value="operator">
                Operator ({users.filter((u) => u.peran === "operator").length})
              </option>
            </NativeSelect>
          </div>
        </div>

        <Card className="p-0 gap-0 overflow-hidden">
          {filteredUsers.length === 0 ? (
            <div className="py-[48px] px-[24px] text-center text-[14px] text-[#6B7085]">
              {search.trim() || roleFilter !== "Semua"
                ? "Tidak ada akun pengguna yang sesuai dengan filter pencarian."
                : "Memuat daftar akun pengguna dari Supabase..."}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama &amp; Email</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Peran</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <p className="font-semibold text-[#1E2235]">{u.nama}</p>
                      <p className="text-[12px] text-[#6B7085]">
                        {u.peran === "guru" ? "Login pakai Nama Lengkap" : u.email}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono text-[13px] text-[#646464]">
                      {u.username}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="rounded-[8px] px-[10px] py-0.5">
                        {u.peran === "kepala_paud"
                          ? "Kepala PAUD"
                          : u.peran === "operator"
                            ? "Operator"
                            : "Guru"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={u.statusAktif ? "success" : "destructive"}
                        className="rounded-[8px] px-[10px] py-0.5"
                      >
                        {u.statusAktif ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-[6px]">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(u)}
                          className="h-8 px-2.5 text-[12px]"
                        >
                          <Pencil className="size-[13px]" />
                          <span>Ubah</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setResetTarget(u)}
                          className="h-8 px-2.5 text-[12px]"
                        >
                          <KeyRound className="size-[13px]" />
                          <span>Reset Sandi</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => toggleActive(u)}
                          className={`h-8 px-2.5 text-[12px] ${
                            u.statusAktif
                              ? "border-[#EE443F]/40 text-[#EE443F] hover:bg-[#FDECEC] hover:border-[#EE443F]/60"
                              : "border-[#43B75D]/40 text-[#2B8A44] hover:bg-[#E7F6EE] hover:border-[#43B75D]/60"
                          }`}
                        >
                          <Power className="size-[13px]" />
                          <span>{u.statusAktif ? "Nonaktifkan" : "Aktifkan"}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(u)}
                          title="Hapus akun pengguna"
                          aria-label={`Hapus ${u.nama}`}
                          className="size-8 text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F]"
                        >
                          <Trash2 className="size-[15px]" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      {/* Modal Tambah Akun Pengguna Baru */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Tambah Akun Pengguna Baru</DialogTitle>
            <DialogDescription>
              Daftarkan akun login baru untuk Guru, Kepala PAUD, atau Operator.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateUser} className="flex flex-col gap-[14px]">
            {addError ? (
              <Alert title="Gagal mendaftarkan pengguna" description={addError} />
            ) : null}

            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Peran Akses
              </label>
              <NativeSelect
                value={newPeran}
                onChange={(e) =>
                  setNewPeran(e.target.value as PenggunaCmsItem["peran"])
                }
                className="h-[46px] text-[15px]"
              >
                <option value="guru">Guru (PWA Mobile)</option>
                <option value="kepala_paud">Kepala PAUD (CMS Desktop)</option>
                <option value="operator">Operator PAUD (CMS Desktop)</option>
              </NativeSelect>
            </div>

            <Input
              label="Nama Lengkap / Nama Tampilan"
              placeholder={
                newPeran === "guru"
                  ? "Contoh: Bu Sinta Dewi"
                  : newPeran === "kepala_paud"
                    ? "Contoh: Ibu Ratna Sari"
                    : "Contoh: Operator Administrasi"
              }
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
            />

            {newPeran !== "guru" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                <Input
                  label="Email Login"
                  type="email"
                  placeholder="kepsek@gmail.com"
                  value={newEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewEmail(val);
                    if (!usernameTouched) {
                      const suggested = val
                        .split("@")[0]
                        .toLowerCase()
                        .replace(/[^a-z0-9._-]/g, "");
                      setNewUsername(suggested);
                    }
                  }}
                />
                <Input
                  label="Username"
                  placeholder="Contoh: kepsek06"
                  value={newUsername}
                  onChange={(e) => {
                    setUsernameTouched(true);
                    setNewUsername(e.target.value);
                  }}
                />
              </div>
            ) : null}

            <Input
              label="Kata Sandi Awal (Min. 6 Karakter)"
              type={showNewPassword ? "text" : "password"}
              placeholder="Minimal 6 karakter"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowNewPassword((p) => !p)}
                  className="text-[#6B7085] hover:text-[#1E2235] cursor-pointer"
                >
                  {showNewPassword ? (
                    <EyeOff className="size-[18px]" />
                  ) : (
                    <Eye className="size-[18px]" />
                  )}
                </button>
              }
            />

            {newPeran === "guru" ? (
              <div className="rounded-[14px] bg-[#F7F8FA] border border-[#E6E8EE] p-[14px] flex flex-col gap-[12px]">
                <p className="text-[12px] text-[#4E61F6] font-semibold flex items-center gap-[6px]">
                  <Info className="size-[14px] shrink-0" />
                  <span>
                    Sinkron Otomatis ke Menu Guru &amp; Kelas serta Kepala PAUD
                  </span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                  <Input
                    label="No. UKG (Opsional)"
                    placeholder="Contoh: 201502..."
                    value={newNip}
                    onChange={(e) => setNewNip(e.target.value)}
                  />
                  <Input
                    label="No. Telepon"
                    placeholder="0812-..."
                    value={newNoTelp}
                    onChange={(e) => setNewNoTelp(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[14px] font-medium text-[#131927]">
                    Penugasan Awal Kelas Mengajar (Opsional)
                  </label>
                  <NativeSelect
                    value={newKelasAwal}
                    onChange={(e) => setNewKelasAwal(e.target.value)}
                    className="h-[44px] text-[14px]"
                  >
                    <option value="">— Atur nanti lewat menu Guru &amp; Kelas —</option>
                    {kelasList.map((k) => (
                      <option key={k.id} value={k.namaKelas}>
                        {k.namaKelas} ({k.tahunAjaran}
                        {k.guruMengajar !== "Belum ditentukan"
                          ? ` · Bersama: ${k.guruMengajar}`
                          : ""}
                        )
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-[#6B7085] flex items-center gap-[6px]">
                <Info className="size-[14px] text-[#4E61F6] shrink-0" />
                <span>
                  Akun ini didaftarkan langsung ke Supabase Authentication dan saat
                  login akan diarahkan ke dasbor{" "}
                  <strong>
                    {newPeran === "kepala_paud" ? "Kepala PAUD" : "Operator"}
                  </strong>
                  .
                </span>
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowAddModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isCreating}>
                {isCreating ? "Mendaftarkan..." : "Simpan Pengguna"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Ubah Akun Pengguna */}
      <Dialog
        open={Boolean(editingUser)}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null);
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Ubah Akun Pengguna</DialogTitle>
            <DialogDescription>
              Perbarui nama tampilan, username login, peran, atau status akses akun.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="flex flex-col gap-[14px]">
            {formError ? (
              <Alert title="Gagal menyimpan perubahan" description={formError} />
            ) : null}

            {editingUser?.peran !== "guru" ? (
              <div className="flex flex-col gap-[6px]">
                <span className="text-[14px] font-medium text-[#131927]">
                  Email Login (Terikat ke Supabase Auth)
                </span>
                <div className="h-[44px] px-[12px] rounded-[12px] bg-[#F7F8FA] border border-[#E6E8EE] flex items-center text-[14px] text-[#6B7085]">
                  {editingUser?.email}
                </div>
              </div>
            ) : null}

            <Input
              label="Nama Lengkap / Tampilan"
              placeholder="Contoh: Bu Marsuli"
              value={draftNama}
              onChange={(e) => setDraftNama(e.target.value)}
            />

            <Input
              label="Username Login"
              placeholder="Contoh: marsuli"
              value={draftUsername}
              onChange={(e) => setDraftUsername(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Peran Akses
                </label>
                <NativeSelect
                  value={draftPeran}
                  onChange={(e) =>
                    setDraftPeran(e.target.value as PenggunaCmsItem["peran"])
                  }
                  className="h-[46px] text-[15px]"
                >
                  <option value="guru">Guru</option>
                  <option value="kepala_paud">Kepala PAUD</option>
                  <option value="operator">Operator</option>
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Status Akses
                </label>
                <NativeSelect
                  value={draftStatusAktif ? "aktif" : "nonaktif"}
                  onChange={(e) =>
                    setDraftStatusAktif(e.target.value === "aktif")
                  }
                  className="h-[46px] text-[15px]"
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </NativeSelect>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setEditingUser(null)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Reset Kata Sandi */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Kirim Tautan Reset Kata Sandi?</DialogTitle>
            <DialogDescription>
              Sistem akan mengirimkan email pemulihan kata sandi resmi Supabase ke{" "}
              <strong>{resetTarget?.email}</strong> ({resetTarget?.nama}).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setResetTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="default"
              disabled={isSendingReset}
              onClick={handleConfirmResetPassword}
            >
              {isSendingReset ? "Mengirim..." : "Kirim Email Reset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Pengguna */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Hapus Akun {deleteTarget?.nama}?</DialogTitle>
            <DialogDescription>
              Akun <strong>{deleteTarget?.email}</strong> akan dihapus dari daftar
              pengguna
              {deleteTarget?.peran === "guru"
                ? " beserta profilnya di menu Data Guru"
                : ""}
              . Jika hanya ingin menangguhkan sementara, gunakan tombol{" "}
              <strong>Nonaktifkan</strong>.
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
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Menghapus..." : "Ya, Hapus Akun"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DesktopShell>
  );
}
