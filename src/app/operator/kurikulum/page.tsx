"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Pencil, Plus } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { IndikatorItem } from "@/lib/data/guruStore";
import type { PeriodeCmsItem, TemplatNarasiItem } from "@/lib/data/cmsStore";
import {
  activatePeriodeInSupabase,
  createIndikatorInSupabase,
  fetchKurikulumCmsFromSupabase,
  updateTemplatNarasiInSupabase,
  upsertPeriodeInSupabase,
} from "@/lib/supabase/syncService";
import { formatIsoDateToId } from "@/lib/utils/wibDate";

export default function OperatorKurikulumPage() {
  const [tab, setTab] = useState<"periode" | "indikator" | "templat">("templat");
  const [periodeList, setPeriodeList] = useState<PeriodeCmsItem[]>([]);
  const [indikatorList, setIndikatorList] = useState<IndikatorItem[]>([]);
  const [templatList, setTemplatList] = useState<TemplatNarasiItem[]>([]);
  const [aspekOptions, setAspekOptions] = useState<{ id: number; nama: string }[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftKalimat, setDraftKalimat] = useState("");
  const [templatError, setTemplatError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Modal Tambah / Ubah Periode Penilaian
  const [showPeriodeModal, setShowPeriodeModal] = useState(false);
  const [editingPeriodeId, setEditingPeriodeId] = useState<number | null>(null);
  const [tahunAjaran, setTahunAjaran] = useState("2026/2027");
  const [semester, setSemester] = useState<"1" | "2">("1");
  const [tanggalMulai, setTanggalMulai] = useState("2026-07-13");
  const [tanggalSelesai, setTanggalSelesai] = useState("2026-12-20");
  const [periodeError, setPeriodeError] = useState("");

  // Modal Tambah Indikator
  const [showAddIndikator, setShowAddIndikator] = useState(false);
  const [selectedAspekId, setSelectedAspekId] = useState<number>(1);
  const [kodeIndikator, setKodeIndikator] = useState("");
  const [deskripsiIndikator, setDeskripsiIndikator] = useState("");
  const [indikatorError, setIndikatorError] = useState("");

  const reloadKurikulum = async () => {
    const res = await fetchKurikulumCmsFromSupabase();
    setPeriodeList(res.periodeList);
    setIndikatorList(res.indikatorList);
    setTemplatList(res.templatList);
    setAspekOptions(res.aspekList);
    if (res.aspekList[0]) {
      setSelectedAspekId(res.aspekList[0].id);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      reloadKurikulum().catch(() => {});
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleActivatePeriode = async (idPeriode: number) => {
    const ok = await activatePeriodeInSupabase(idPeriode);
    if (ok) {
      await reloadKurikulum();
      setSavedNotice("Periode penilaian aktif berhasil diperbarui di Supabase.");
    }
  };

  const openAddPeriode = () => {
    setEditingPeriodeId(null);
    setTahunAjaran("2026/2027");
    setSemester("2");
    setTanggalMulai("2027-01-05");
    setTanggalSelesai("2027-06-20");
    setPeriodeError("");
    setShowPeriodeModal(true);
  };

  const openEditPeriode = (p: PeriodeCmsItem) => {
    setEditingPeriodeId(p.id);
    setTahunAjaran(p.tahunAjaran);
    setSemester(p.semester);
    setTanggalMulai(p.tanggalMulai);
    setTanggalSelesai(p.tanggalSelesai);
    setPeriodeError("");
    setShowPeriodeModal(true);
  };

  const handleSavePeriode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPeriodeError("");

    const res = await upsertPeriodeInSupabase({
      idPeriode: editingPeriodeId,
      tahunAjaran,
      semester,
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
      editingPeriodeId
        ? "Rentang tanggal periode penilaian berhasil diperbarui di Supabase."
        : "Periode penilaian baru berhasil ditambahkan ke Supabase."
    );
  };

  const handleAddIndikator = async (e: React.FormEvent) => {
    e.preventDefault();
    setIndikatorError("");
    if (!kodeIndikator.trim() || !deskripsiIndikator.trim()) {
      setIndikatorError("Kode indikator dan deskripsi wajib diisi.");
      return;
    }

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
    setKodeIndikator("");
    setDeskripsiIndikator("");
    setShowAddIndikator(false);
    setSavedNotice("Indikator baru berhasil disimpan ke database.");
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
      subtitle="Atur semester aktif, daftar indikator penilaian, dan templat kalimat otomatis rapor."
      actions={
        tab === "periode" ? (
          <button
            type="button"
            onClick={openAddPeriode}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Periode</span>
          </button>
        ) : tab === "indikator" ? (
          <button
            type="button"
            onClick={() => {
              setIndikatorError("");
              setShowAddIndikator(true);
            }}
            className="h-[38px] px-[14px] rounded-[10px] bg-[#4E61F6] text-[13px] font-semibold text-white hover:bg-[#3D50E0] inline-flex items-center gap-[6px] cursor-pointer"
          >
            <Plus className="size-[16px]" />
            <span>Tambah Indikator</span>
          </button>
        ) : null
      }
    >
      <div className="flex flex-col gap-[16px]">
        {savedNotice ? (
          <div className="rounded-[12px] border border-[#43B75D] bg-[#E7F6EE] px-[14px] py-[10px] flex items-center gap-[8px] text-[14px] font-semibold text-[#131927]">
            <CheckCircle2 className="size-[18px] text-[#2B8A44]" />
            <span>{savedNotice}</span>
          </div>
        ) : null}

        <div className="inline-flex gap-[8px]">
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
              onClick={() => setTab(t.id)}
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
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] overflow-hidden">
            {periodeList.length === 0 ? (
              <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada periode penilaian di database. Jalankan fix_all_permissions_and_seed.sql di Supabase.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F8FA] border-b border-[#E6E8EE] text-[12px] font-semibold text-[#6B7085]">
                    <th className="py-[12px] px-[20px]">Tahun Ajaran</th>
                    <th className="py-[12px] px-[16px]">Semester</th>
                    <th className="py-[12px] px-[16px]">Rentang Tanggal</th>
                    <th className="py-[12px] px-[16px]">Status</th>
                    <th className="py-[12px] px-[20px] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EE] text-[14px]">
                  {periodeList.map((p) => (
                    <tr key={p.id}>
                      <td className="py-[14px] px-[20px] font-semibold text-[#1E2235]">
                        {p.tahunAjaran}
                      </td>
                      <td className="py-[14px] px-[16px]">Semester {p.semester}</td>
                      <td className="py-[14px] px-[16px] text-[#646464]">
                        {formatIsoDateToId(p.tanggalMulai) || p.tanggalMulai} s.d.{" "}
                        {formatIsoDateToId(p.tanggalSelesai) || p.tanggalSelesai}
                      </td>
                      <td className="py-[14px] px-[16px]">
                        <span
                          className={`h-[26px] px-[10px] rounded-[8px] text-[12px] font-semibold inline-flex items-center ${
                            p.status === "aktif"
                              ? "bg-[#E7F6EE] text-[#2B8A44]"
                              : "bg-[#F7F8FA] text-[#6B7085]"
                          }`}
                        >
                          {p.status === "aktif" ? "Aktif" : "Selesai"}
                        </span>
                      </td>
                      <td className="py-[14px] px-[20px] text-right">
                        <div className="inline-flex items-center justify-end gap-[8px]">
                          <button
                            type="button"
                            onClick={() => openEditPeriode(p)}
                            className="h-[32px] px-[10px] rounded-[8px] border border-[#E5E7EA] text-[12px] font-semibold text-[#1E2235] hover:border-[#4E61F6] hover:text-[#4E61F6] inline-flex items-center gap-[5px] cursor-pointer"
                          >
                            <Pencil className="size-[13px]" />
                            <span>Ubah Tanggal</span>
                          </button>
                          {p.status !== "aktif" ? (
                            <button
                              type="button"
                              onClick={() => handleActivatePeriode(p.id)}
                              className="h-[32px] px-[12px] rounded-[8px] border border-[#4E61F6] text-[12px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE] cursor-pointer"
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
        ) : null}

        {tab === "indikator" ? (
          <section className="bg-white border border-[#E6E8EE] rounded-[16px] divide-y divide-[#E6E8EE]">
            {indikatorList.length === 0 ? (
              <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada indikator penilaian terdaftar.
              </div>
            ) : (
              indikatorList.map((ind) => (
                <div
                  key={ind.id}
                  className="px-[20px] py-[14px] flex items-center justify-between gap-[12px]"
                >
                  <div>
                    <p className="text-[14px] font-semibold text-[#1E2235]">
                      {ind.label}
                    </p>
                    <p className="text-[12px] text-[#6B7085]">Kode: {ind.kode}</p>
                  </div>
                  <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                    {ind.aspek}
                  </span>
                </div>
              ))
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

      {/* Modal Tambah / Ubah Periode Penilaian */}
      {showPeriodeModal ? (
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
              {editingPeriodeId
                ? "Ubah Periode Penilaian"
                : "Tambah Periode Penilaian"}
            </h3>
            {periodeError ? (
              <Alert title="Gagal menyimpan" description={periodeError} />
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <Input
                label="Tahun Ajaran"
                placeholder="Contoh: 2026/2027"
                value={tahunAjaran}
                onChange={(e) => setTahunAjaran(e.target.value)}
              />
              <div className="flex flex-col gap-[8px]">
                <label className="text-[15px] font-medium leading-[22px] text-[#131927]">
                  Semester
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value as "1" | "2")}
                  className="h-[46px] rounded-[12px] border-[1.5px] border-[#E5E7EA] px-[12px] text-[15px] text-[#131927] bg-white"
                >
                  <option value="1">Semester 1 (Ganjil)</option>
                  <option value="2">Semester 2 (Genap)</option>
                </select>
              </div>
            </div>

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

            <div className="flex justify-end gap-[10px] pt-[6px]">
              <Button
                type="button"
                variant="outline"
                fullWidth={false}
                onClick={() => setShowPeriodeModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false}>
                Simpan Periode
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Tambah Indikator */}
      {showAddIndikator ? (
        <div
          className="fixed inset-0 z-50 bg-[rgba(14,16,32,0.45)] flex items-center justify-center p-[24px]"
          onClick={() => setShowAddIndikator(false)}
        >
          <form
            onSubmit={handleAddIndikator}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] bg-white rounded-[20px] p-[24px] flex flex-col gap-[14px]"
          >
            <h3 className="text-[18px] font-bold text-[#1E2235]">
              Tambah Indikator Penilaian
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
                onClick={() => setShowAddIndikator(false)}
              >
                Batal
              </Button>
              <Button type="submit" fullWidth={false}>
                Simpan Indikator
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </DesktopShell>
  );
}
