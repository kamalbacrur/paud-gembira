"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Pencil,
  Plus,
  Power,
  Trash2,
  X,
} from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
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
  const [newPassword, setNewPassword] = useState("paud123");
  const [showNewPassword, setShowNewPassword] = useState(false);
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
    setNewPassword("paud123");
    setShowNewPassword(false);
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

    if (!newNama.trim() || !newEmail.trim() || !newUsername.trim() || !newPassword.trim()) {
      setAddError("Nama lengkap, email login, username, dan kata sandi awal wajib diisi.");
      return;
    }
    if (newPassword.trim().length < 6) {
      setAddError("Kata sandi awal minimal harus 6 karakter.");
      return;
    }

    setIsCreating(true);
    try {
      const res = await createPenggunaInSupabase({
        nama: newNama.trim(),
        email: newEmail.trim(),
        username: newUsername.trim(),
        password: newPassword.trim(),
        peran: newPeran,
        nip: newPeran === "guru" ? newNip.trim() : undefined,
        noTelepon: newPeran === "guru" ? newNoTelp.trim() : undefined,
        kelasAwal: newPeran === "guru" ? newKelasAwal.trim() : undefined,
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
      title="Akun Pengguna"
      subtitle="Tambah dan kelola akun Guru, Kepala PAUD, serta Operator beserta hak aksesnya."
      actions={
        <button
          type="button"
          onClick={openAddModal}
          className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
        >
          <Plus className="size-[16px]" />
          <span>Tambah Pengguna</span>
        </button>
      }
    >
      <div className="flex flex-col gap-[16px]">
        {errorAlert ? (
          <Alert title="Perhatian Akses Pengguna" description={errorAlert} />
        ) : null}

        {notice ? (
          <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] px-[16px] py-[12px] flex items-center justify-between gap-[8px] text-[14px] font-semibold text-[#131927]">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-[18px] text-[#2B8A44] shrink-0" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="cursor-pointer"
            >
              <X className="size-[16px] text-[#646464]" />
            </button>
          </div>
        ) : null}

        {/* Baris Pencarian & Filter Peran */}
        <div className="flex flex-wrap items-center justify-between gap-[12px]">
          <div className="flex items-center gap-[10px] w-full max-w-[380px] rounded-[12px] border border-[#E5E7EA] bg-white px-[14px] py-[10px]">
            <img src="/icons/search.svg" alt="" width={18} height={18} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, atau username..."
              className="flex-1 text-[14px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-[42px] px-[14px] rounded-[12px] border border-[#E5E7EA] bg-white text-[14px] font-medium text-[#1E2235]"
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
          </select>
        </div>

        <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
          {filteredUsers.length === 0 ? (
            <div className="py-[48px] px-[24px] text-center text-[14px] text-[#6B7085]">
              {search.trim() || roleFilter !== "Semua"
                ? "Tidak ada akun pengguna yang sesuai dengan filter pencarian."
                : "Memuat daftar akun pengguna dari Supabase..."}
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                  <th className="py-[12px] px-[20px]">Nama &amp; Email</th>
                  <th className="py-[12px] px-[16px]">Username</th>
                  <th className="py-[12px] px-[16px]">Peran</th>
                  <th className="py-[12px] px-[16px]">Status</th>
                  <th className="py-[12px] px-[20px] text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F7F8FA]/60">
                    <td className="py-[14px] px-[20px]">
                      <p className="font-semibold text-[#1E2235]">{u.nama}</p>
                      <p className="text-[12px] text-[#6B7085]">{u.email}</p>
                    </td>
                    <td className="py-[14px] px-[16px] font-mono text-[13px] text-[#646464]">
                      {u.username}
                    </td>
                    <td className="py-[14px] px-[16px]">
                      <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                        {u.peran === "kepala_paud"
                          ? "Kepala PAUD"
                          : u.peran === "operator"
                            ? "Operator"
                            : "Guru"}
                      </span>
                    </td>
                    <td className="py-[14px] px-[16px]">
                      <span
                        className={`h-[24px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
                          u.statusAktif
                            ? "bg-[#E7F6EE] text-[#2B8A44]"
                            : "bg-[#FDECEC] text-[#EE443F]"
                        }`}
                      >
                        {u.statusAktif ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="py-[14px] px-[20px] text-right">
                      <div className="inline-flex items-center justify-end gap-[6px]">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="h-[32px] px-[10px] rounded-[8px] border border-[#E6E8EE] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center gap-[5px] cursor-pointer"
                        >
                          <Pencil className="size-[13px]" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetTarget(u)}
                          className="h-[32px] px-[10px] rounded-[8px] border border-[#E6E8EE] text-[12px] font-semibold text-[#1E2235] hover:bg-[#F7F8FA] inline-flex items-center gap-[5px] cursor-pointer"
                        >
                          <KeyRound className="size-[13px]" />
                          <span>Reset Sandi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(u)}
                          className={`h-[32px] px-[10px] rounded-[8px] border text-[12px] font-semibold inline-flex items-center gap-[5px] cursor-pointer ${
                            u.statusAktif
                              ? "border-[#EE443F]/40 text-[#EE443F] hover:bg-[#FDECEC]"
                              : "border-[#43B75D]/40 text-[#2B8A44] hover:bg-[#E7F6EE]"
                          }`}
                        >
                          <Power className="size-[13px]" />
                          <span>{u.statusAktif ? "Nonaktifkan" : "Aktifkan"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          title="Hapus akun pengguna"
                          aria-label={`Hapus ${u.nama}`}
                          className="p-[7px] rounded-[8px] text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F] cursor-pointer"
                        >
                          <Trash2 className="size-[15px]" />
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

      {/* Modal Tambah Akun Pengguna Baru */}
      {showAddModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleCreateUser}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] max-h-[90dvh] overflow-y-auto bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Tambah Akun Pengguna Baru
            </h3>
            {addError ? (
              <Alert title="Gagal mendaftarkan pengguna" description={addError} />
            ) : null}

            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Peran Akses
              </label>
              <select
                value={newPeran}
                onChange={(e) =>
                  setNewPeran(e.target.value as PenggunaCmsItem["peran"])
                }
                className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
              >
                <option value="guru">Guru (PWA Mobile)</option>
                <option value="kepala_paud">Kepala PAUD (CMS Desktop)</option>
                <option value="operator">Operator PAUD (CMS Desktop)</option>
              </select>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Email Login"
                type="email"
                placeholder="sinta@gmail.com"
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
                placeholder="Contoh: sinta"
                value={newUsername}
                onChange={(e) => {
                  setUsernameTouched(true);
                  setNewUsername(e.target.value);
                }}
              />
            </div>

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
                    label="NIP (Opsional)"
                    placeholder="19940101..."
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
                  <select
                    value={newKelasAwal}
                    onChange={(e) => setNewKelasAwal(e.target.value)}
                    className="h-[44px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[14px] text-[#131927] bg-white"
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
                  </select>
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

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowAddModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isCreating}>
                {isCreating ? "Mendaftarkan..." : "Simpan Pengguna"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Ubah Akun Pengguna */}
      {editingUser ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setEditingUser(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Ubah Akun Pengguna
            </h3>
            {formError ? (
              <Alert title="Gagal menyimpan perubahan" description={formError} />
            ) : null}

            <div className="flex flex-col gap-[6px]">
              <span className="text-[14px] font-medium text-[#131927]">
                Email Login (Terikat ke Supabase Auth)
              </span>
              <div className="h-[44px] px-[12px] rounded-[12px] bg-[#F7F8FA] border border-[#E6E8EE] flex items-center text-[14px] text-[#6B7085]">
                {editingUser.email}
              </div>
            </div>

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
                <select
                  value={draftPeran}
                  onChange={(e) =>
                    setDraftPeran(e.target.value as PenggunaCmsItem["peran"])
                  }
                  className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  <option value="guru">Guru</option>
                  <option value="kepala_paud">Kepala PAUD</option>
                  <option value="operator">Operator</option>
                </select>
              </div>

              <div className="flex flex-col gap-[6px]">
                <label className="text-[15px] font-medium text-[#131927]">
                  Status Akses
                </label>
                <select
                  value={draftStatusAktif ? "aktif" : "nonaktif"}
                  onChange={(e) =>
                    setDraftStatusAktif(e.target.value === "aktif")
                  }
                  className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setEditingUser(null)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Konfirmasi Reset Kata Sandi */}
      {resetTarget ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setResetTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Kirim Tautan Reset Kata Sandi?
            </h3>
            <p className="text-[14px] leading-[21px] text-[#6B7085]">
              Sistem akan mengirimkan email pemulihan kata sandi resmi Supabase ke{" "}
              <strong>{resetTarget.email}</strong> ({resetTarget.nama}).
            </p>
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setResetTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                fullWidth={false}
                disabled={isSendingReset}
                onClick={handleConfirmResetPassword}
              >
                {isSendingReset ? "Mengirim..." : "Kirim Email Reset"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Konfirmasi Hapus Pengguna */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Hapus Akun {deleteTarget.nama}?
            </h3>
            <p className="text-[14px] leading-[21px] text-[#6B7085]">
              Akun <strong>{deleteTarget.email}</strong> akan dihapus dari daftar
              pengguna{deleteTarget.peran === "guru"
                ? " beserta profilnya di menu Data Guru"
                : ""}. Jika hanya ingin menangguhkan sementara, gunakan tombol{" "}
              <strong>Nonaktifkan</strong>.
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
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="h-[44px] px-[18px] rounded-[12px] bg-[#EE443F] text-[14px] font-semibold text-white hover:bg-[#D63631] disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? "Menghapus..." : "Ya, Hapus Akun"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </DesktopShell>
  );
}
