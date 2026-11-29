"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Pencil, Power, X } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { PenggunaCmsItem } from "@/lib/data/cmsStore";
import {
  fetchPenggunaCmsFromSupabase,
  sendResetPasswordEmail,
  togglePenggunaStatusInSupabase,
  updatePenggunaInSupabase,
} from "@/lib/supabase/syncService";

export default function OperatorPenggunaPage() {
  const [users, setUsers] = useState<PenggunaCmsItem[]>([]);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal Ubah Akun Pengguna
  const [editingUser, setEditingUser] = useState<PenggunaCmsItem | null>(null);
  const [draftNama, setDraftNama] = useState("");
  const [draftUsername, setDraftUsername] = useState("");
  const [draftPeran, setDraftPeran] =
    useState<PenggunaCmsItem["peran"]>("guru");
  const [draftStatusAktif, setDraftStatusAktif] = useState(true);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Modal Konfirmasi Reset Sandi
  const [resetTarget, setResetTarget] = useState<PenggunaCmsItem | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);

  const reloadUsers = async () => {
    const rows = await fetchPenggunaCmsFromSupabase();
    setUsers(rows);
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      reloadUsers().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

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
      await reloadUsers();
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
      await reloadUsers();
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
            res.errorMessage ?? "Periksa batas pengiriman email (rate limit) di Supabase Auth."
          }`
        );
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <DesktopShell
      role="operator"
      title="Akun Pengguna"
      subtitle="Kelola profil akun, peran akses, kata sandi, dan status aktif seluruh Guru, Kepala PAUD, serta Operator."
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

        <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
          {users.length === 0 ? (
            <div className="py-[48px] px-[24px] text-center text-[14px] text-[#6B7085]">
              Memuat daftar akun pengguna dari Supabase...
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
                {users.map((u) => (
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
                      <div className="inline-flex items-center justify-end gap-[8px]">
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
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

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
    </DesktopShell>
  );
}
