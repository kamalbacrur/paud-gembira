"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, Power } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Alert } from "@/components/ui/Alert";
import { INITIAL_PENGGUNA_CMS, type PenggunaCmsItem } from "@/lib/data/cmsStore";

export default function OperatorPenggunaPage() {
  const [users, setUsers] = useState<PenggunaCmsItem[]>(INITIAL_PENGGUNA_CMS);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Layar 8.23 & 8.24 Operator terakhir tidak bisa dinonaktifkan
  const toggleActive = (user: PenggunaCmsItem) => {
    setErrorAlert(null);
    setNotice(null);

    if (user.peran === "operator" && user.statusAktif) {
      const activeOperators = users.filter(
        (u) => u.peran === "operator" && u.statusAktif
      ).length;
      if (activeOperators <= 1) {
        setErrorAlert(
          "Operator terakhir tidak bisa dinonaktifkan. Tambahkan akun operator aktif lain terlebih dahulu."
        );
        return;
      }
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id ? { ...u, statusAktif: !u.statusAktif } : u
      )
    );
    setNotice(
      `Akun ${user.nama} berhasil ${user.statusAktif ? "dinonaktifkan" : "diaktifkan kembali"}.`
    );
  };

  // Layar 8.22 Atur ulang kata sandi pengguna
  const handleResetPassword = (user: PenggunaCmsItem) => {
    setErrorAlert(null);
    setNotice(`Tautan atur ulang kata sandi telah dikirim ke ${user.email}.`);
  };

  return (
    <DesktopShell
      role="operator"
      title="Akun Pengguna"
      subtitle="Kelola akun Guru, Kepala PAUD, dan Operator beserta status aksesnya."
    >
      <div className="flex flex-col gap-[16px]">
        {errorAlert ? (
          <Alert
            title="Operator terakhir tidak bisa dinonaktifkan"
            description={errorAlert}
          />
        ) : null}

        {notice ? (
          <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] px-[16px] py-[12px] flex items-center gap-[8px] text-[14px] font-semibold text-[#131927]">
            <CheckCircle2 className="size-[18px] text-[#2B8A44]" />
            <span>{notice}</span>
          </div>
        ) : null}

        <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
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
                    <div className="inline-flex items-center gap-[8px]">
                      <button
                        type="button"
                        onClick={() => handleResetPassword(u)}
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
        </section>
      </div>
    </DesktopShell>
  );
}
