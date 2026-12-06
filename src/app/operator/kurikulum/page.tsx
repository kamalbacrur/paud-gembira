"use client";

import { useEffect, useState } from "react";
import {
  CalendarRange,
  CheckCircle2,
  Pencil,
  Plus,
  Power,
  Search,
  Sparkles,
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
import { Textarea } from "@/components/ui/textarea";
import type { IndikatorItem } from "@/lib/data/guruStore";
import type {
  PeriodeCmsItem,
  SifatKejadianAnekdot,
  TemplatAnekdotItem,
  TemplatNarasiItem,
} from "@/lib/data/cmsStore";
import { renderTemplatAnekdotText } from "@/lib/data/defaultTemplatAnekdot";
import {
  activatePeriodeInSupabase,
  createIndikatorInSupabase,
  createTemplatAnekdotInSupabase,
  deleteIndikatorInSupabase,
  deleteTemplatAnekdotInSupabase,
  fetchKurikulumCmsFromSupabase,
  fetchTemplatAnekdotFromSupabase,
  toggleTemplatAnekdotStatusInSupabase,
  updateIndikatorInSupabase,
  updateTemplatAnekdotInSupabase,
  updateTemplatNarasiInSupabase,
  upsertPeriodeInSupabase,
} from "@/lib/supabase/syncService";
import { formatIsoDateToId } from "@/lib/utils/wibDate";

export default function OperatorKurikulumPage() {
  const [tab, setTab] = useState<"periode" | "indikator" | "templat" | "anekdot">("periode");
  const [periodeList, setPeriodeList] = useState<PeriodeCmsItem[]>([]);
  const [indikatorList, setIndikatorList] = useState<IndikatorItem[]>([]);
  const [templatList, setTemplatList] = useState<TemplatNarasiItem[]>([]);
  const [anekdotTemplates, setAnekdotTemplates] = useState<TemplatAnekdotItem[]>([]);
  const [isAnekdotTableMigrated, setIsAnekdotTableMigrated] = useState(true);
  const [aspekOptions, setAspekOptions] = useState<{ id: number; nama: string }[]>([]);

  // Filter Tab Templat Anekdot
  const [anekdotAspekFilter, setAnekdotAspekFilter] = useState<string>("Semua");
  const [anekdotSifatFilter, setAnekdotSifatFilter] = useState<
    "Semua" | SifatKejadianAnekdot
  >("Semua");
  const [anekdotSearch, setAnekdotSearch] = useState("");

  // Modal Tambah / Ubah Templat Anekdot
  const [showAnekdotModal, setShowAnekdotModal] = useState(false);
  const [editingAnekdot, setEditingAnekdot] = useState<TemplatAnekdotItem | null>(null);
  const [ankAspekId, setAnkAspekId] = useState<number>(1);
  const [ankLabel, setAnkLabel] = useState("");
  const [ankSifat, setAnkSifat] = useState<SifatKejadianAnekdot>("positif");
  const [ankUraian, setAnkUraian] = useState("");
  const [ankTindakLanjut, setAnkTindakLanjut] = useState("");
  const [ankStatusAktif, setAnkStatusAktif] = useState(true);
  const [ankFormError, setAnkFormError] = useState("");
  const [isSavingAnekdot, setIsSavingAnekdot] = useState(false);

  // Modal Hapus Templat Anekdot
  const [deleteAnekdotTarget, setDeleteAnekdotTarget] =
    useState<TemplatAnekdotItem | null>(null);
  const [isDeletingAnekdot, setIsDeletingAnekdot] = useState(false);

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
    const [res, ankRes] = await Promise.all([
      fetchKurikulumCmsFromSupabase(),
      fetchTemplatAnekdotFromSupabase(),
    ]);
    setPeriodeList(res.periodeList);
    setIndikatorList(res.indikatorList);
    setTemplatList(res.templatList);
    setAspekOptions(res.aspekList);
    setAnekdotTemplates(ankRes.rows);
    setIsAnekdotTableMigrated(ankRes.migrated);
    if (res.aspekList[0] && !editingIndikator) {
      setSelectedAspekId(res.aspekList[0].id);
    }
    if (res.aspekList[0] && !editingAnekdot) {
      setAnkAspekId(res.aspekList[0].id);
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

  const openAddAnekdotTemplate = () => {
    setEditingAnekdot(null);
    setAnkAspekId(aspekOptions[0]?.id ?? 1);
    setAnkLabel("");
    setAnkSifat("positif");
    setAnkUraian("{nama_anak} ");
    setAnkTindakLanjut("");
    setAnkStatusAktif(true);
    setAnkFormError("");
    setShowAnekdotModal(true);
  };

  const openEditAnekdotTemplate = (item: TemplatAnekdotItem) => {
    setEditingAnekdot(item);
    const matchedAspek =
      aspekOptions.find((a) => a.id === item.idAspek)?.id ??
      aspekOptions.find(
        (a) => a.nama.toLowerCase() === item.aspek.toLowerCase()
      )?.id ??
      aspekOptions[0]?.id ??
      1;
    setAnkAspekId(matchedAspek);
    setAnkLabel(item.labelSingkat);
    setAnkSifat(item.sifatKejadian);
    setAnkUraian(item.templatUraian);
    setAnkTindakLanjut(item.templatTindakLanjut);
    setAnkStatusAktif(item.statusAktif);
    setAnkFormError("");
    setShowAnekdotModal(true);
  };

  const handleSaveAnekdotTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnkFormError("");
    setActionAlert(null);

    if (!isAnekdotTableMigrated) {
      setAnkFormError(
        "Tabel templat_anekdot belum diaktifkan di Supabase. Jalankan supabase/migrate_templat_anekdot.sql di SQL Editor terlebih dahulu."
      );
      return;
    }

    if (!ankLabel.trim() || !ankUraian.trim() || !ankTindakLanjut.trim()) {
      setAnkFormError(
        "Label kejadian, templat uraian, dan templat tindak lanjut wajib diisi."
      );
      return;
    }

    const placeholders = ankUraian.match(/\{[^}]+\}/g) ?? [];
    const invalid = placeholders.filter((p) => p !== "{nama_anak}");
    if (invalid.length > 0) {
      setAnkFormError(
        `Penanda ${invalid.join(", ")} tidak dikenali. Gunakan hanya {nama_anak}.`
      );
      return;
    }

    setIsSavingAnekdot(true);
    try {
      if (editingAnekdot) {
        const res = await updateTemplatAnekdotInSupabase(editingAnekdot.id, {
          idAspek: ankAspekId,
          labelSingkat: ankLabel.trim(),
          sifatKejadian: ankSifat,
          templatUraian: ankUraian.trim(),
          templatTindakLanjut: ankTindakLanjut.trim(),
          statusAktif: ankStatusAktif,
        });
        if (!res.synced) {
          setAnkFormError(
            res.errorMessage ?? "Gagal memperbarui templat anekdot."
          );
          return;
        }
        await reloadKurikulum();
        setShowAnekdotModal(false);
        setSavedNotice(
          `Templat anekdot "${ankLabel.trim()}" berhasil diperbarui dan disinkronkan ke PWA Guru.`
        );
      } else {
        const res = await createTemplatAnekdotInSupabase({
          idAspek: ankAspekId,
          labelSingkat: ankLabel.trim(),
          sifatKejadian: ankSifat,
          templatUraian: ankUraian.trim(),
          templatTindakLanjut: ankTindakLanjut.trim(),
          statusAktif: ankStatusAktif,
        });
        if (!res.synced) {
          setAnkFormError(
            res.errorMessage ?? "Gagal menyimpan templat anekdot baru."
          );
          return;
        }
        await reloadKurikulum();
        setShowAnekdotModal(false);
        setSavedNotice(
          `Templat anekdot "${ankLabel.trim()}" berhasil ditambahkan ke daftar pilihan cepat Guru.`
        );
      }
    } finally {
      setIsSavingAnekdot(false);
    }
  };

  const handleToggleAnekdotStatus = async (item: TemplatAnekdotItem) => {
    if (!isAnekdotTableMigrated) {
      setActionAlert(
        "Jalankan file supabase/migrate_templat_anekdot.sql di Supabase SQL Editor untuk mengaktifkan penyimpanan perubahan."
      );
      return;
    }
    setActionAlert(null);
    const nextStatus = !item.statusAktif;
    const res = await toggleTemplatAnekdotStatusInSupabase(item.id, nextStatus);
    if (!res.synced) {
      setActionAlert(res.errorMessage ?? "Gagal mengubah status templat anekdot.");
      return;
    }
    setAnekdotTemplates((prev) =>
      prev.map((t) => (t.id === item.id ? { ...t, statusAktif: nextStatus } : t))
    );
    setSavedNotice(
      `Templat "${item.labelSingkat}" ${nextStatus ? "diaktifkan" : "dinonaktifkan"}.`
    );
  };

  const handleConfirmDeleteAnekdot = async () => {
    if (!deleteAnekdotTarget) return;
    setIsDeletingAnekdot(true);
    setActionAlert(null);
    try {
      const label = deleteAnekdotTarget.labelSingkat;
      const res = await deleteTemplatAnekdotInSupabase(deleteAnekdotTarget.id);
      setDeleteAnekdotTarget(null);
      if (!res.deleted) {
        setActionAlert(res.errorMessage ?? "Gagal menghapus templat anekdot.");
        return;
      }
      await reloadKurikulum();
      setSavedNotice(`Templat anekdot "${label}" berhasil dihapus.`);
    } finally {
      setIsDeletingAnekdot(false);
    }
  };

  const filteredAnekdotTemplates = anekdotTemplates.filter((item) => {
    if (anekdotAspekFilter !== "Semua" && item.aspek !== anekdotAspekFilter) {
      return false;
    }
    if (
      anekdotSifatFilter !== "Semua" &&
      item.sifatKejadian !== anekdotSifatFilter
    ) {
      return false;
    }
    if (anekdotSearch.trim()) {
      const q = anekdotSearch.trim().toLowerCase();
      return (
        item.labelSingkat.toLowerCase().includes(q) ||
        item.templatUraian.toLowerCase().includes(q) ||
        item.templatTindakLanjut.toLowerCase().includes(q) ||
        item.aspek.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <DesktopShell
      role="operator"
      title="Kurikulum, Periode & Templat Narasi"
      subtitle="Atur 2 periode semester aktif (Ganjil & Genap), daftar indikator perkembangan, dan templat rapor."
      actions={
        tab === "indikator" ? (
          <Button size="sm" onClick={openAddIndikator}>
            <Plus className="size-[16px]" />
            <span>Tambah Indikator</span>
          </Button>
        ) : tab === "anekdot" ? (
          <Button size="sm" onClick={openAddAnekdotTemplate}>
            <Plus className="size-[16px]" />
            <span>Tambah Templat Anekdot</span>
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-[16px]">
        {actionAlert ? (
          <Alert title="Tindakan belum dapat dilakukan" description={actionAlert} />
        ) : null}

        {savedNotice ? (
          <Alert variant="success" className="flex items-center justify-between py-2.5 px-4">
            <div className="flex items-center gap-[8px]">
              <CheckCircle2 className="size-[18px] text-[#1A7F4B] shrink-0" />
              <AlertDescription className="text-[14px] font-semibold text-[#131927]">
                {savedNotice}
              </AlertDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSavedNotice(null)}
              className="size-7 text-[#646464] hover:text-[#131927]"
            >
              <X className="size-[16px]" />
            </Button>
          </Alert>
        ) : null}

        <div className="flex flex-nowrap sm:flex-wrap gap-[8px] overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { id: "periode", label: `Periode Penilaian (${periodeList.length})` },
              { id: "indikator", label: `Aspek & Indikator (${indikatorList.length})` },
              { id: "templat", label: `Templat Narasi (${templatList.length})` },
              { id: "anekdot", label: `Templat Anekdot (${anekdotTemplates.length})` },
            ] as const
          ).map((t) => (
            <Button
              key={t.id}
              type="button"
              variant={tab === t.id ? "default" : "outline"}
              size="default"
              onClick={() => {
                setActionAlert(null);
                setTab(t.id);
              }}
              className={`shrink-0 ${tab !== t.id ? "text-[#646464]" : ""}`}
            >
              {t.label}
            </Button>
          ))}
        </div>

        {tab === "periode" ? (
          <div className="flex flex-col gap-[14px]">
            <Alert variant="info" className="py-3 px-4">
              <CalendarRange className="size-[18px] text-[#4E61F6] shrink-0" />
              <AlertDescription className="text-[13px] text-[#1E2235]">
                Periode penilaian menggunakan <strong>2 state tetap</strong> (
                <strong>Semester 1 Ganjil</strong> &amp; <strong>Semester 2 Genap</strong>).
                Anda dapat menyesuaikan rentang tanggal masing-masing semester kapan saja,
                sedangkan arsip semester sebelumnya tersimpan otomatis di menu{" "}
                <strong>Data Anak &amp; Rapor → Riwayat Semester</strong>.
              </AlertDescription>
            </Alert>

            <Card className="p-0 gap-0 overflow-hidden">
              {periodeList.length === 0 ? (
                <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                  Memuat konfigurasi Semester 1 &amp; Semester 2...
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Semester</TableHead>
                      <TableHead>Tahun Ajaran</TableHead>
                      <TableHead>Rentang Waktu Pelaksanaan</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {periodeList.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-semibold text-[#1E2235]">
                          Semester {p.semester}{" "}
                          <span className="font-normal text-[#6B7085]">
                            ({p.semester === "1" ? "Ganjil" : "Genap"})
                          </span>
                        </TableCell>
                        <TableCell className="font-medium text-[#1E2235]">
                          {p.tahunAjaran}
                        </TableCell>
                        <TableCell className="text-[#646464]">
                          {formatIsoDateToId(p.tanggalMulai) || p.tanggalMulai} s.d.{" "}
                          {formatIsoDateToId(p.tanggalSelesai) || p.tanggalSelesai}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={p.status === "aktif" ? "success" : "muted"}
                            className="rounded-[8px] px-[10px] py-1"
                          >
                            {p.status === "aktif" ? "Semester Aktif" : "Tidak Aktif"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-[8px]">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditPeriode(p)}
                              className="h-8 px-3 text-[12px]"
                            >
                              <Pencil className="size-[13px]" />
                              <span>Atur Rentang Waktu</span>
                            </Button>
                            {p.status !== "aktif" ? (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleActivatePeriode(p)}
                                className="h-8 px-3 text-[12px]"
                              >
                                Jadikan Aktif
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </div>
        ) : null}

        {tab === "indikator" ? (
          <Card className="p-0 gap-0 divide-y divide-[#E6E8EE] overflow-hidden">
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
                    className="px-4 sm:px-[20px] py-[14px] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-[16px] hover:bg-[#F7F8FA]/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-[#1E2235]">
                        {ind.aspek} · {rawDesc}
                      </p>
                      <p className="text-[12px] text-[#6B7085]">Kode: {ind.kode}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-[8px] shrink-0">
                      <Badge variant="secondary" className="rounded-[8px] px-[10px] py-0.5">
                        {ind.aspek}
                      </Badge>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditIndikator(ind)}
                        aria-label={`Ubah ${ind.kode}`}
                        title="Ubah indikator"
                        className="h-8 px-2.5 text-[12px]"
                      >
                        <Pencil className="size-[13px]" />
                        <span>Ubah</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteIndikatorTarget(ind)}
                        aria-label={`Hapus ${ind.kode}`}
                        title="Hapus indikator"
                        className="size-8 text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F]"
                      >
                        <Trash2 className="size-[15px]" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </Card>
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
              <Card className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                Belum ada templat narasi di database. Jalankan fix_all_permissions_and_seed.sql di Supabase.
              </Card>
            ) : (
              templatList.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <Card
                    key={item.id}
                    className="p-[20px] gap-[10px]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-[10px]">
                        <h3 className="text-[15px] font-semibold text-[#1E2235]">
                          {item.aspek}
                        </h3>
                        <Badge variant="secondary" className="rounded-[8px] px-[10px] py-0.5">
                          {item.capaian}
                        </Badge>
                      </div>
                      {!isEditing ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => {
                            setEditingId(item.id);
                            setDraftKalimat(item.kalimat);
                            setTemplatError(null);
                          }}
                          className="h-auto p-0 text-[13px] font-semibold"
                        >
                          Ubah Templat
                        </Button>
                      ) : null}
                    </div>

                    {isEditing ? (
                      <div className="flex flex-col gap-[10px]">
                        <Textarea
                          rows={3}
                          value={draftKalimat}
                          onChange={(e) => setDraftKalimat(e.target.value)}
                          className="border-[#4E61F6] text-[14px]"
                        />
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <p className="text-[12px] text-[#6B7085]">
                            Gunakan penanda <code>{"{nama_anak}"}</code> untuk nama siswa otomatis.
                          </p>
                          <div className="flex justify-end gap-[8px]">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingId(null)}
                            >
                              Batal
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleSaveTemplat(item.id)}
                            >
                              Simpan
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[14px] leading-[22px] text-[#646464]">
                        {item.kalimat}
                      </p>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        ) : null}

        {tab === "anekdot" ? (
          <div className="flex flex-col gap-[14px]">
            {!isAnekdotTableMigrated ? (
              <Alert variant="warning" className="py-3 px-4">
                <Sparkles className="size-[18px] text-[#C87A0A] shrink-0" />
                <AlertDescription className="text-[13px] text-[#1E2235]">
                  <p className="font-semibold">
                    Menampilkan 48 templat bawaan siap pakai (Mode Lokal)
                  </p>
                  <p className="text-[#646464] mt-[2px]">
                    Agar Operator dapat menambah, mengubah, atau menonaktifkan templat
                    langsung ke database, jalankan file{" "}
                    <code className="px-[5px] py-[1px] rounded bg-white border border-[#E6E8EE]">
                      supabase/migrate_templat_anekdot.sql
                    </code>{" "}
                    sekali di Supabase SQL Editor.
                  </p>
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="info" className="py-3 px-4">
                <Sparkles className="size-[18px] text-[#4E61F6] shrink-0" />
                <AlertDescription className="text-[13px] text-[#1E2235]">
                  Templat yang berstatus <strong>Aktif</strong> otomatis muncul sebagai
                  pilihan cepat (<em>Quick-Pick Chip</em>) di HP Guru saat mencatat
                  anekdot, lengkap dengan <strong>Uraian</strong>,{" "}
                  <strong>Aspek</strong>, dan <strong>Tindak Lanjut</strong>.
                </AlertDescription>
              </Alert>
            )}

            {/* Bar Filter & Pencarian Templat Anekdot */}
            <Card className="p-[14px] rounded-[14px] flex-row flex-wrap items-center gap-[10px]">
              <div className="flex-1 min-w-[220px]">
                <Input
                  type="text"
                  value={anekdotSearch}
                  onChange={(e) => setAnekdotSearch(e.target.value)}
                  placeholder="Cari label kejadian, uraian, atau tindak lanjut..."
                  leftIcon={<Search className="size-[16px]" />}
                />
              </div>

              <div className="w-full sm:w-[220px]">
                <NativeSelect
                  value={anekdotAspekFilter}
                  onChange={(e) => setAnekdotAspekFilter(e.target.value)}
                >
                  <option value="Semua">Semua Aspek ({anekdotTemplates.length})</option>
                  {Array.from(new Set(anekdotTemplates.map((t) => t.aspek))).map(
                    (aspekName) => (
                      <option key={aspekName} value={aspekName}>
                        {aspekName}
                      </option>
                    )
                  )}
                </NativeSelect>
              </div>

              <div className="w-full sm:w-[190px]">
                <NativeSelect
                  value={anekdotSifatFilter}
                  onChange={(e) =>
                    setAnekdotSifatFilter(
                      e.target.value as "Semua" | SifatKejadianAnekdot
                    )
                  }
                >
                  <option value="Semua">Semua Sifat</option>
                  <option value="positif">Pencapaian Positif</option>
                  <option value="pendampingan">Perlu Pendampingan</option>
                </NativeSelect>
              </div>
            </Card>

            {/* Daftar Templat Anekdot */}
            <Card className="p-0 gap-0 overflow-hidden">
              {filteredAnekdotTemplates.length === 0 ? (
                <div className="py-[48px] px-[24px] text-center text-[#6B7085] text-[14px]">
                  Tidak ada templat anekdot yang sesuai dengan filter.
                </div>
              ) : (
                <div className="divide-y divide-[#E6E8EE]">
                  {filteredAnekdotTemplates.map((item) => (
                    <div
                      key={item.id}
                      className={`px-[20px] py-[16px] flex flex-col gap-[8px] transition-colors ${
                        item.statusAktif
                          ? "hover:bg-[#F7F8FA]/60"
                          : "bg-[#F7F8FA]/70 opacity-70"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-[10px]">
                        <div className="flex flex-wrap items-center gap-[8px]">
                          <span className="text-[14px] font-bold text-[#1E2235]">
                            {item.labelSingkat}
                          </span>
                          <Badge
                            variant={item.sifatKejadian === "positif" ? "success" : "warning"}
                            className="rounded-[7px] px-[9px] py-0.5 text-[11px]"
                          >
                            {item.sifatKejadian === "positif"
                              ? "Pencapaian Positif"
                              : "Perlu Pendampingan"}
                          </Badge>
                          <Badge
                            variant="secondary"
                            className="rounded-[7px] px-[9px] py-0.5 text-[11px]"
                          >
                            {item.aspek}
                          </Badge>
                          {!item.statusAktif ? (
                            <Badge
                              variant="muted"
                              className="rounded-[7px] px-[9px] py-0.5 text-[11px]"
                            >
                              Nonaktif
                            </Badge>
                          ) : null}
                        </div>

                        <div className="inline-flex items-center gap-[6px] shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleAnekdotStatus(item)}
                            title={
                              item.statusAktif
                                ? "Nonaktifkan templat"
                                : "Aktifkan templat"
                            }
                            className={`h-8 px-2.5 text-[12px] ${
                              item.statusAktif
                                ? "text-[#646464] hover:border-[#FFAA00] hover:text-[#B87400]"
                                : "border-[#43B75D] text-[#2B8A44] bg-[#E7F6EE]/50"
                            }`}
                          >
                            <Power className="size-[13px]" />
                            <span>{item.statusAktif ? "Nonaktifkan" : "Aktifkan"}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditAnekdotTemplate(item)}
                            className="h-8 px-2.5 text-[12px]"
                          >
                            <Pencil className="size-[13px]" />
                            <span>Ubah</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteAnekdotTarget(item)}
                            title="Hapus templat"
                            className="size-8 text-[#6B7085] hover:bg-[#FDECEC] hover:text-[#EE443F]"
                          >
                            <Trash2 className="size-[15px]" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-[10px] text-[13px] leading-[19px]">
                        <div className="rounded-[10px] bg-[#F7F8FA] border border-[#E6E8EE]/70 px-[12px] py-[9px]">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7085] mb-[2px]">
                            Uraian Kejadian
                          </p>
                          <p className="text-[#1E2235]">{item.templatUraian}</p>
                        </div>
                        <div className="rounded-[10px] bg-[#F7F8FA] border border-[#E6E8EE]/70 px-[12px] py-[9px]">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7085] mb-[2px]">
                            Tindak Lanjut Guru
                          </p>
                          <p className="text-[#454A5E]">{item.templatTindakLanjut}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        ) : null}
      </div>

      {/* Modal Ubah Rentang Waktu Periode Semester */}
      <Dialog
        open={showPeriodeModal && Boolean(editingPeriode)}
        onOpenChange={setShowPeriodeModal}
      >
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              Atur Rentang Waktu Semester {editingPeriode?.semester} (
              {editingPeriode?.semester === "1" ? "Ganjil" : "Genap"})
            </DialogTitle>
            <DialogDescription>
              Sesuaikan tahun ajaran dan tanggal pelaksanaan semester berjalan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePeriode} className="flex flex-col gap-[14px]">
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

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowPeriodeModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSavingPeriode}>
                {isSavingPeriode ? "Menyimpan..." : "Simpan Rentang Waktu"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah / Ubah Indikator */}
      <Dialog open={showIndikatorModal} onOpenChange={setShowIndikatorModal}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {editingIndikator
                ? `Ubah Indikator (${editingIndikator.kode})`
                : "Tambah Indikator Penilaian"}
            </DialogTitle>
            <DialogDescription>
              Pilih aspek perkembangan dan lengkapi kode serta deskripsi indikator.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveIndikator} className="flex flex-col gap-[14px]">
            {indikatorError ? (
              <Alert title="Gagal menyimpan" description={indikatorError} />
            ) : null}
            <div className="flex flex-col gap-[6px]">
              <label className="text-[15px] font-medium text-[#131927]">
                Aspek Perkembangan
              </label>
              <NativeSelect
                value={selectedAspekId}
                onChange={(e) => setSelectedAspekId(Number(e.target.value))}
                className="h-[46px] text-[15px]"
              >
                {aspekOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nama}
                  </option>
                ))}
              </NativeSelect>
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
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowIndikatorModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSavingIndikator}>
                {isSavingIndikator ? "Menyimpan..." : "Simpan Indikator"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Indikator */}
      <Dialog
        open={Boolean(deleteIndikatorTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteIndikatorTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>
              Hapus Indikator {deleteIndikatorTarget?.kode}?
            </DialogTitle>
            <DialogDescription>
              Indikator <strong>{deleteIndikatorTarget?.label}</strong> akan dihapus
              dari daftar kurikulum apabila belum digunakan pada catatan observasi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setDeleteIndikatorTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              disabled={isDeletingIndikator}
              onClick={handleConfirmDeleteIndikator}
            >
              {isDeletingIndikator ? "Menghapus..." : "Ya, Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah / Ubah Templat Anekdot */}
      <Dialog open={showAnekdotModal} onOpenChange={setShowAnekdotModal}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>
              {editingAnekdot
                ? "Ubah Templat Anekdot"
                : "Tambah Templat Anekdot Baru"}
            </DialogTitle>
            <DialogDescription>
              Buat templat pilihan cepat kejadian anekdot untuk mempermudah pencatatan Guru di HP.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAnekdotTemplate} className="flex flex-col gap-[14px]">
            {ankFormError ? (
              <Alert title="Gagal menyimpan" description={ankFormError} />
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
              <div className="flex flex-col gap-[6px]">
                <label className="text-[14px] font-medium text-[#131927]">
                  Aspek Perkembangan
                </label>
                <NativeSelect
                  value={ankAspekId}
                  onChange={(e) => setAnkAspekId(Number(e.target.value))}
                  className="h-[46px] text-[14px]"
                >
                  {aspekOptions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nama}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-[6px]">
                <label className="text-[14px] font-medium text-[#131927]">
                  Sifat Kejadian
                </label>
                <NativeSelect
                  value={ankSifat}
                  onChange={(e) =>
                    setAnkSifat(e.target.value as SifatKejadianAnekdot)
                  }
                  className="h-[46px] text-[14px]"
                >
                  <option value="positif">Pencapaian Positif</option>
                  <option value="pendampingan">Perlu Pendampingan</option>
                </NativeSelect>
              </div>
            </div>

            <Input
              label="Label Singkat (Tampil di Tombol Chip HP Guru)"
              placeholder="Contoh: Mau berbagi & bergantian"
              value={ankLabel}
              onChange={(e) => setAnkLabel(e.target.value)}
            />

            <div className="flex flex-col gap-[6px]">
              <div className="flex items-center justify-between gap-[8px]">
                <label className="text-[14px] font-medium text-[#131927]">
                  Templat Uraian Kejadian (Objektif)
                </label>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() =>
                    setAnkUraian((prev) =>
                      prev.includes("{nama_anak}")
                        ? prev
                        : `{nama_anak} ${prev.trimStart()}`
                    )
                  }
                  className="h-auto p-0 text-[12px] font-semibold"
                >
                  + Sisipkan {"{nama_anak}"}
                </Button>
              </div>
              <Textarea
                rows={3}
                value={ankUraian}
                onChange={(e) => setAnkUraian(e.target.value)}
                placeholder="Contoh: {nama_anak} meminjamkan mainannya kepada teman dan bergantian dengan tenang."
              />
              {ankUraian.trim() ? (
                <div className="rounded-[10px] bg-[#EEF0FE]/60 px-[12px] py-[8px] text-[12.5px] text-[#1E2235]">
                  <span className="font-semibold text-[#4E61F6]">Pratinjau: </span>
                  {renderTemplatAnekdotText(ankUraian, "Alya")}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-[6px]">
              <label className="text-[14px] font-medium text-[#131927]">
                Templat Tindak Lanjut Guru
              </label>
              <Textarea
                rows={2}
                value={ankTindakLanjut}
                onChange={(e) => setAnkTindakLanjut(e.target.value)}
                placeholder="Contoh: Berikan pujian spesifik atas sikap berbagi anak agar menjadi teladan di kelas."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowAnekdotModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="default" disabled={isSavingAnekdot}>
                {isSavingAnekdot ? "Menyimpan..." : "Simpan Templat"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Templat Anekdot */}
      <Dialog
        open={Boolean(deleteAnekdotTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteAnekdotTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Hapus Templat Anekdot?</DialogTitle>
            <DialogDescription>
              Templat <strong>{deleteAnekdotTarget?.labelSingkat}</strong> akan
              dihapus dari daftar pilihan cepat Guru. Catatan anekdot yang sudah
              tersimpan sebelumnya tetap aman.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setDeleteAnekdotTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              disabled={isDeletingAnekdot}
              onClick={handleConfirmDeleteAnekdot}
            >
              {isDeletingAnekdot ? "Menghapus..." : "Ya, Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DesktopShell>
  );
}
