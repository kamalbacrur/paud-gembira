"use client";

import { useEffect, useState } from "react";
import { CalendarRange, CheckCircle2, Pencil, Plus, Trash2, X } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { IndikatorItem } from "@/lib/data/guruStore";
import type { PeriodeCmsItem, TemplatNarasiItem } from "@/lib/data/cmsStore";
import {
  activatePeriodeInSupabase,
  createIndikatorInSupabase,
  deleteIndikatorInSupabase,
  fetchKurikulumCmsFromSupabase,
  updateIndikatorInSupabase,
  updateTemplatNarasiInSupabase,
  upsertPeriodeInSupabase,
} from "@/lib/supabase/syncService";
import { formatIsoDateToId } from "@/lib/utils/wibDate";

export default function OperatorKurikulumPage() {
  const [tab, setTab] = useState<"periode" | "indikator" | "templat">("periode");
  const [periodeList, setPeriodeList] = useState<PeriodeCmsItem[]>([]);
  const [indikatorList, setIndikatorList] = useState<IndikatorItem[]>([]);
  const [templatList, setTemplatList] = useState<TemplatNarasiItem[]>([]);
  const [aspekOptions, setAspekOptions] = useState<{ id: number; nama: string }[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftKalimat, setDraftKalimat] = useState("");
  const [templatError, setTemplatError] = useState<string | null>(null);
  const [actionAlert, setActionAlert] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Modal Ubah Rentang Waktu Periode Semester (State 2 Semester: Sem 1 & Sem 2)
  const [showPeriodeModal, setShowPeriodeModal] = useState(false);
  const [editingPeriode, setEditingPeriode] = useState<PeriodeCmsItem | null>(null);
  const [tahunAjaran, setTahunAjaran] = useState("2026/2027");
  const [tanggalMulai, setTanggalMulai] = useState("2026-07-13");
  const [tanggalSelesai, setTanggalSelesai] = useState("2026-12-20");
  const [periodeError, setPeriodeError] = useState("");
  const [isSavingPeriode, setIsSavingPeriode] = useState(false);

  // Modal Tambah / Ubah Indikator
  const [showIndikatorModal, setShowIndikatorModal] = useState(false);
  const [editingIndikator, setEditingIndikator] = useState<IndikatorItem | null>(null);
  const [selectedAspekId, setSelectedAspekId] = useState<number>(1);
  const [kodeIndikator, setKodeIndikator] = useState("");
  const [deskripsiIndikator, setDeskripsiIndikator] = useState("");
  const [indikatorError, setIndikatorError] = useState("");
  const [isSavingIndikator, setIsSavingIndikator] = useState(false);

  // Modal Hapus Indikator
  const [deleteIndikatorTarget, setDeleteIndikatorTarget] =
    useState<IndikatorItem | null>(null);
  const [isDeletingIndikator, setIsDeletingIndikator] = useState(false);

  const reloadKurikulum = async () => {
    const res = await fetchKurikulumCmsFromSupabase();
    setPeriodeList(res.periodeList);
    setIndikatorList(res.indikatorList);
    setTemplatList(res.templatList);
    setAspekOptions(res.aspekList);
    if (res.aspekList[0] && !editingIndikator) {
      setSelectedAspekId(res.aspekList[0].id);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      reloadKurikulum().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleActivatePeriode = async (p: PeriodeCmsItem) => {
    setActionAlert(null);
    const ok = await activatePeriodeInSupabase(p.id);
    if (ok) {
      await reloadKurikulum();
      setSavedNotice(
        `Semester ${p.semester} (${p.tahunAjaran}) kini menjadi periode penilaian aktif di seluruh sistem.`
      );
    } else {
      setActionAlert("Gagal mengaktifkan periode penilaian di Supabase.");
    }
  };

  const openEditPeriode = (p: PeriodeCmsItem) => {
    setEditingPeriode(p);
    setTahunAjaran(p.tahunAjaran);
    setTanggalMulai(p.tanggalMulai);
    setTanggalSelesai(p.tanggalSelesai);
    setPeriodeError("");
    setShowPeriodeModal(true);
  };

  const handleSavePeriode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPeriode) return;
    setPeriodeError("");
    setIsSavingPeriode(true);
    try {
      const res = await upsertPeriodeInSupabase({
        idPeriode: editingPeriode.id,
        tahunAjaran,
        semester: editingPeriode.semester,
        tanggalMulai,
        tanggalSelesai,
      });

      if (!res.synced) {
        setPeriodeError(res.errorMessage ?? "Gagal menyimpan periode penilaian.");
        return;
      }

      await reloadKurikulum();
      setShowPeriodeModal(false);
      setSavedNotice(
        `Rentang waktu Semester ${editingPeriode.semester} (${tahunAjaran.trim()}) berhasil diperbarui.`
      );
    } finally {
      setIsSavingPeriode(false);
    }
  };

  const openAddIndikator = () => {
    setEditingIndikator(null);
    setSelectedAspekId(aspekOptions[0]?.id ?? 1);
    setKodeIndikator("");
    setDeskripsiIndikator("");
    setIndikatorError("");
    setShowIndikatorModal(true);
  };

  const openEditIndikator = (ind: IndikatorItem) => {
    setEditingIndikator(ind);
    const matchedAspek =
      ind.idAspek ??
      aspekOptions.find(
        (a) => a.nama.toLowerCase() === ind.aspek.toLowerCase()
      )?.id ??
      aspekOptions[0]?.id ??
      1;
    const rawDesc =
      ind.deskripsi ??
      (ind.label.includes(" · ") ? ind.label.split(" · ").slice(1).join(" · ") : ind.label);
    setSelectedAspekId(matchedAspek);
    setKodeIndikator(ind.kode);
    setDeskripsiIndikator(rawDesc);
    setIndikatorError("");
    setShowIndikatorModal(true);
  };

  const handleSaveIndikator = async (e: React.FormEvent) => {
    e.preventDefault();
    setIndikatorError("");
    setActionAlert(null);

    if (!kodeIndikator.trim() || !deskripsiIndikator.trim()) {
      setIndikatorError("Kode indikator dan deskripsi wajib diisi.");
      return;
    }

    setIsSavingIndikator(true);
    try {
      if (editingIndikator) {
        const res = await updateIndikatorInSupabase(editingIndikator.id, {
          idAspek: selectedAspekId,
          kode: kodeIndikator.trim(),
          deskripsi: deskripsiIndikator.trim(),
        });
        if (!res.synced) {
          setIndikatorError(res.errorMessage ?? "Gagal memperbarui indikator.");
          return;
        }
        await reloadKurikulum();
        setShowIndikatorModal(false);
        setSavedNotice(
          `Indikator ${kodeIndikator.trim().toUpperCase()} berhasil diperbarui dan disinkronkan ke PWA Guru.`
        );
      } else {
        const res = await createIndikatorInSupabase({
          idAspek: selectedAspekId,
          kode: kodeIndikator.trim(),
          deskripsi: deskripsiIndikator.trim(),
        });
        if (!res.synced) {
          setIndikatorError(res.errorMessage ?? "Gagal menyimpan indikator.");
          return;
        }
        await reloadKurikulum();
        setShowIndikatorModal(false);
        setSavedNotice("Indikator baru berhasil disimpan ke database dan PWA Guru.");
      }
    } finally {
      setIsSavingIndikator(false);
    }
  };

  const handleConfirmDeleteIndikator = async () => {
    if (!deleteIndikatorTarget) return;
    setIsDeletingIndikator(true);
    setActionAlert(null);
    try {
      const targetKode = deleteIndikatorTarget.kode;
      const res = await deleteIndikatorInSupabase(deleteIndikatorTarget.id);
      setDeleteIndikatorTarget(null);
      if (!res.deleted) {
        setActionAlert(res.errorMessage ?? "Gagal menghapus indikator.");
        return;
      }
      await reloadKurikulum();
      setSavedNotice(`Indikator ${targetKode} berhasil dihapus dari database.`);
    } finally {
      setIsDeletingIndikator(false);
    }
  };

  const handleSaveTemplat = async (id: number) => {
    setTemplatError(null);
    setSavedNotice(null);

    const placeholders = draftKalimat.match(/\{[^}]+\}/g) ?? [];
    const invalid = placeholders.filter((p) => p !== "{nama_anak}");
    if (invalid.length > 0) {
      setTemplatError(
        `Penanda ${invalid.join(", ")} tidak dikenali. Gunakan hanya penanda {nama_anak}.`
      );
      return;
    }

    const ok = await updateTemplatNarasiInSupabase(id, draftKalimat.trim());
    if (ok) {
      setTemplatList((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, kalimat: draftKalimat.trim() } : t
        )
      );
      setEditingId(null);
      setSavedNotice("Templat narasi berhasil diperbarui di Supabase.");
    } else {
      setTemplatError("Gagal menyimpan templat narasi ke Supabase.");
    }
  };

  return (
    <DesktopShell
      role="operator"
      title="Kurikulum, Periode & Templat Narasi"
      subtitle="Atur 2 periode semester aktif (Ganjil & Genap), daftar indikator perkembangan, dan templat rapor."
      actions={
        tab === "indikator" ? (
          <button
            type="button"
            onClick={openAddIndikator}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Indikator</span>
          </button>
        ) : null
      }
    >
      <div className="flex flex-col gap-[16px]">
        {actionAlert ? (
          <Alert title="Tindakan belum dapat dilakukan" description={actionAlert} />
        ) : null}

        {savedNotice ? (
          <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] px-[14px] py-[10px] flex items-center justify-between gap-[8px] text-[14px] font-semibold text-[#131927]">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-[18px] text-[#2B8A44] shrink-0" />
              <span>{savedNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setSavedNotice(null)}
              className="cursor-pointer"
            >
              <X className="size-[16px] text-[#646464]" />
            </button>
          </div>
        ) : null}

        <div className="inline-flex flex-wrap gap-[8px]">
          {(
            [
              { id: "periode", label: `Periode Penilaian (${periodeList.length})` },
              { id: "indikator", label: `Aspek & Indikator (${indikatorList.length})` },
              { id: "templat", label: `Templat Narasi (${templatList.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActionAlert(null);
                setTab(t.id);
              }}
              className={`h-[40px] px-[16px] rounded-[12px] text-[14px] font-semibold cursor-pointer ${
                tab === t.id
                  ? "bg-[#4E61F6] text-white"
                  : "bg-white border border-[#E6E8EE] text-[#646464]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "periode" ? (
          <div className="flex flex-col gap-[14px]">
            <div className="rounded-[12px] bg-[#EEF0FE]/60 border border-[#4E61F6]/20 px-[16px] py-[12px] flex items-center gap-[10px] text-[13px] text-[#1E2235]">
              <CalendarRange className="size-[18px] text-[#4E61F6] shrink-0" />
              <span>
                Periode penilaian menggunakan <strong>2 state tetap</strong> (
                <strong>Semester 1 Ganjil</strong> &amp; <strong>Semester 2 Genap</strong>).
                Anda dapat menyesuaikan rentang tanggal masing-masing semester kapan saja,
                sedangkan arsip semester sebelumnya tersimpan otomatis di menu{" "}
                <strong>Data Anak &amp; Rapor → Riwayat Semester</strong>.
              </span>
            </div>

            <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
              {periodeList.length === 0 ? (
                <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                  Memuat konfigurasi Semester 1 &amp; Semester 2...
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                      <th className="py-[12px] px-[20px]">Semester</th>
                      <th className="py-[12px] px-[16px]">Tahun Ajaran</th>
                      <th className="py-[12px] px-[16px]">Rentang Waktu Pelaksanaan</th>
                      <th className="py-[12px] px-[16px]">Status</th>
                      <th className="py-[12px] px-[20px] text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                    {periodeList.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F7F8FA]/60">
                        <td className="py-[16px] px-[20px] font-semibold text-[#1E2235]">
                          Semester {p.semester}{" "}
                          <span className="font-normal text-[#6B7085]">
                            ({p.semester === "1" ? "Ganjil" : "Genap"})
                          </span>
                        </td>
                        <td className="py-[16px] px-[16px] font-medium text-[#1E2235]">
                          {p.tahunAjaran}
                        </td>
                        <td className="py-[16px] px-[16px] text-[#646464]">
                          {formatIsoDateToId(p.tanggalMulai) || p.tanggalMulai} s.d.{" "}
                          {formatIsoDateToId(p.tanggalSelesai) || p.tanggalSelesai}
                        </td>
                        <td className="py-[16px] px-[16px]">
                          <span
                            className={`h-[26px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
                              p.status === "aktif"
                                ? "bg-[#E7F6EE] text-[#2B8A44]"
                                : "bg-[#F7F8FA] text-[#6B7085]"
                            }`}
                          >
                            {p.status === "aktif" ? "Semester Aktif" : "Tidak Aktif"}
                          </span>
                        </td>
                        <td className="py-[16px] px-[20px] text-right">
                          <div className="inline-flex items-center justify-end gap-[8px]">
                            <button
                              type="button"
                              onClick={() => openEditPeriode(p)}
                              className="h-[32px] px-[12px] rounded-[8px] border border-[#E5E7EA] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center gap-[5px] cursor-pointer"
                            >
                              <Pencil className="size-[13px]" />
                              <span>Atur Rentang Waktu</span>
                            </button>
                            {p.status !== "aktif" ? (
                              <button
                                type="button"
                                onClick={() => handleActivatePeriode(p)}
                                className="h-[32px] px-[12px] rounded-[8px] bg-[#4E61F6] text-[12px] font-semibold text-white hover:bg-[#3D50E0] cursor-pointer"
                              >
                                Jadikan Aktif
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        ) : null}

        {tab === "indikator" ? (
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] divide-y divide-[#E6E8EE]">
            {indikatorList.length === 0 ? (
              <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada indikator penilaian terdaftar.
              </div>
            ) : (
              indikatorList.map((ind) => {
                const rawDesc =
                  ind.deskripsi ??
                  (ind.label.includes(" · ")
                    ? ind.label.split(" · ").slice(1).join(" · ")
                    : ind.label);
                return (
                  <div
                    key={ind.id}
                    className="px-[20px] py-[14px] flex items-center justify-between gap-[16px] hover:bg-[#F7F8FA]/60"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-[#1E2235]">
                        {ind.aspek} · {rawDesc}
                      </p>
                      <p className="text-[12px] text-[#6B7085]">Kode: {ind.kode}</p>
                    </div>
                    <div className="inline-flex items-center gap-[8px] shrink-0">
                      <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                        {ind.aspek}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditIndikator(ind)}
                        aria-label={`Ubah ${ind.kode}`}
                        title="Ubah indikator"
                        className="h-[32px] px-[10px] rounded-[8px] border border-[#E6E8EE] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center gap-[5px] cursor-pointer"
                      >
                        <Pencil className="size-[13px]" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteIndikatorTarget(ind)}
                        aria-label={`Hapus ${ind.kode}`}
                        title="Hapus indikator"
                        className="p-[7px] rounded-[8px] text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F] cursor-pointer"
                      >
                        <Trash2 className="size-[15px]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        ) : null}

        {tab === "templat" ? (
          <div className="flex flex-col gap-[14px]">
            {templatError ? (
              <Alert
                title="Penanda templat tidak dikenali"
                description={templatError}
              />
            ) : null}

            {templatList.length === 0 ? (
              <div className="bg-white border border-[#E6E8EE] rounded-[16px] py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada templat narasi di database. Jalankan fix_all_permissions_and_seed.sql di Supabase.
              </div>
            ) : (
              templatList.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <section
                    key={item.id}
                    className="bg-white border border-[#E6E8EE] rounded-[16px] p-[20px] flex flex-col gap-[10px]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-[10px]">
                        <h3 className="text-[15px] font-semibold text-[#1E2235]">
                          {item.aspek}
                        </h3>
                        <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                          {item.capaian}
                        </span>
                      </div>
                      {!isEditing ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setDraftKalimat(item.kalimat);
                            setTemplatError(null);
                          }}
                          className="text-[13px] font-semibold text-[#4E61F6] hover:underline cursor-pointer"
                        >
                          Ubah Templat
                        </button>
                      ) : null}
                    </div>

                    {isEditing ? (
                      <div className="flex flex-col gap-[10px]">
                        <textarea
                          rows={3}
                          value={draftKalimat}
                          onChange={(e) => setDraftKalimat(e.target.value)}
                          className="w-full rounded-[10px] border-[1.5px] border-[#4E61F6] p-[12px] text-[14px] text-[#1E2235] focus:outline-none"
                        />
                        <div className="flex items-center justify-between">
                          <p className="text-[12px] text-[#6B7085]">
                            Gunakan penanda <code>{"{nama_anak}"}</code> untuk nama siswa otomatis.
                          </p>
                          <div className="flex gap-[8px]">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="h-[34px] px-[12px] rounded-[8px] border border-[#E5E7EA] text-[13px] font-semibold text-[#646464] cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveTemplat(item.id)}
                              className="h-[34px] px-[14px] rounded-[8px] bg-[#4E61F6] text-[13px] font-semibold text-white cursor-pointer"
                            >
                              Simpan
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[14px] leading-[22px] text-[#646464]">
                        {item.kalimat}
                      </p>
                    )}
                  </section>
                );
              })
            )}
          </div>
        ) : null}
      </div>

      {/* Modal Ubah Rentang Waktu Periode Semester */}
      {showPeriodeModal && editingPeriode ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowPeriodeModal(false)}
        >
          <form
            onSubmit={handleSavePeriode}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Atur Rentang Waktu Semester {editingPeriode.semester} (
              {editingPeriode.semester === "1" ? "Ganjil" : "Genap"})
            </h3>
            {periodeError ? (
              <Alert title="Gagal menyimpan" description={periodeError} />
            ) : null}

            <Input
              label="Tahun Ajaran Berjalan"
              placeholder="Contoh: 2026/2027"
              value={tahunAjaran}
              onChange={(e) => setTahunAjaran(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Tanggal Mulai"
                type="date"
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
              />
              <Input
                label="Tanggal Selesai"
                type="date"
                min={tanggalMulai}
                value={tanggalSelesai}
                onChange={(e) => setTanggalSelesai(e.target.value)}
              />
            </div>

            <p className="text-[12px] text-[#6B7085]">
              Jika Anda mengganti Tahun Ajaran ke tahun berikutnya (misal 2027/2028),
              data semester tahun sebelumnya tetap tersimpan aman sebagai Riwayat Semester.
            </p>

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowPeriodeModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isSavingPeriode}>
                {isSavingPeriode ? "Menyimpan..." : "Simpan Rentang Waktu"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Tambah / Ubah Indikator */}
      {showIndikatorModal ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowIndikatorModal(false)}
        >
          <form
            onSubmit={handleSaveIndikator}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              {editingIndikator
                ? `Ubah Indikator (${editingIndikator.kode})`
                : "Tambah Indikator Penilaian"}
            </h3>
            {indikatorError ? (
              <Alert title="Gagal menyimpan" description={indikatorError} />
            ) : null}
            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Aspek Perkembangan
              </label>
              <select
                value={selectedAspekId}
                onChange={(e) => setSelectedAspekId(Number(e.target.value))}
                className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
              >
                {aspekOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nama}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Kode Indikator"
              placeholder="Contoh: KOG-02"
              value={kodeIndikator}
              onChange={(e) => setKodeIndikator(e.target.value)}
            />
            <Input
              label="Deskripsi Indikator"
              placeholder="Contoh: Mengelompokkan benda berdasarkan ukuran"
              value={deskripsiIndikator}
              onChange={(e) => setDeskripsiIndikator(e.target.value)}
            />
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowIndikatorModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false} disabled={isSavingIndikator}>
                {isSavingIndikator ? "Menyimpan..." : "Simpan Indikator"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Konfirmasi Hapus Indikator */}
      {deleteIndikatorTarget ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setDeleteIndikatorTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Hapus Indikator {deleteIndikatorTarget.kode}?
            </h3>
            <p className="text-[14px] leading-[21px] text-[#6B7085]">
              Indikator <strong>{deleteIndikatorTarget.label}</strong> akan dihapus
              dari daftar kurikulum apabila belum digunakan pada catatan observasi.
            </p>
            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setDeleteIndikatorTarget(null)}
              >
                Batal
              </Button>
              <button
                type="button"
                disabled={isDeletingIndikator}
                onClick={handleConfirmDeleteIndikator}
                className="h-[44px] px-[18px] rounded-[12px] bg-[#EE443F] text-[14px] font-semibold text-white hover:bg-[#D63631] disabled:opacity-50 cursor-pointer"
              >
                {isDeletingIndikator ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </DesktopShell>
  );
}
