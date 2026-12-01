"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Info, Loader2, Lock, Pencil, Send } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import {
  findAnakById,
  ASPEK_LIST,
  loadRaporList,
  saveRaporList,
  type RaporItem,
} from "@/lib/data/guruStore";
import {
  generateDraftNarasiFromSupabase,
  hydrateGuruDataFromSupabase,
  syncRaporToSupabase,
} from "@/lib/supabase/syncService";
import { getWibTime } from "@/lib/utils/wibDate";

function DetailRaporContent() {
  const params = useParams<{ anakId: string }>();
  const router = useRouter();
  const anakId = Number(params.anakId);

  const [rapor, setRapor] = useState<RaporItem | null>(() => {
    const list = loadRaporList();
    return list.find((r) => r.anakId === anakId) ?? null;
  });

  useEffect(() => {
    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          const list = loadRaporList();
          setRapor(list.find((r) => r.anakId === anakId) ?? null);
        }
      })
      .catch(() => {});
  }, [anakId]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftText, setDraftText] = useState("");
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [showLockedView, setShowLockedView] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  if (!rapor) {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center gap-[10px]">
          <p className="text-[16px] font-semibold text-[#1E2235]">
            Data rapor tidak ditemukan
          </p>
          <Link href="/rapor" className="text-[14px] font-semibold text-[#4E61F6]">
            Kembali ke Daftar Rapor
          </Link>
        </div>
      </MobileShell>
    );
  }

  const anak =
    findAnakById(rapor.anakId);

  const persistRapor = (updated: RaporItem) => {
    const next = loadRaporList().map((r) =>
      r.anakId === updated.anakId ? updated : r
    );
    saveRaporList(next);
    setRapor(updated);
    syncRaporToSupabase(updated).catch(() => {});
  };

  // 4.2 -> 4.3 -> 4.4
  const handleGenerateDraft = async () => {
    setIsGenerating(true);
    const generatedDetails = await generateDraftNarasiFromSupabase(
      anak.id,
      anak.nama
    );
    const timeLabel = getWibTime() || "Baru saja";
    persistRapor({
      ...rapor,
      status: "draf",
      savedAtLabel: timeLabel,
      detailAspek:
        rapor.detailAspek.length > 0 ? rapor.detailAspek : generatedDetails,
    });
    setIsGenerating(false);
  };

  const handleSaveAspek = (idx: number) => {
    const nextDetail = rapor.detailAspek.map((d, i) =>
      i === idx ? { ...d, narasi: draftText.trim() || d.narasi } : d
    );
    const now = new Date();
    const timeLabel = `${now.getHours().toString().padStart(2, "0")}.${now
      .getMinutes()
      .toString()
      .padStart(2, "0")}`;
    persistRapor({
      ...rapor,
      detailAspek: nextDetail,
      savedAtLabel: timeLabel,
    });
    setEditingIndex(null);
  };

  // 4.5 -> 4.8
  const handleConfirmSubmit = () => {
    persistRapor({
      ...rapor,
      status: "diajukan",
    });
    setShowSubmitConfirm(false);
    setJustSubmitted(true);
  };

  const handleShareParent = async () => {
    const text = `Rapor Perkembangan Semester 1 ${anak.nama} (PAUD Gembira RW 06) sudah disetujui Kepala PAUD dan siap dibaca.`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `Rapor ${anak.nama}`, text });
        return;
      } catch {
        // user cancelled share sheet
      }
    }
    setShareToast("Tautan rapor siap dibagikan ke WhatsApp Orang Tua.");
  };

  // LAYAR 4.3: Sedang menyusun draf
  if (isGenerating) {
    const totalCatatan =
      rapor.observasiCount + rapor.anekdotCount + rapor.karyaCount;
    return (
      <MobileShell>
        <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
          <div className="size-[40px]" />
          <div>
            <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
              Susun Draf Rapor
            </h1>
            <p className="text-[14px] text-[#646464]">
              {anak.nama} · Semester {rapor.semester}
            </p>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center px-[30px] text-center gap-[14px]">
          <Loader2 className="size-[52px] text-[#4E61F6] animate-spin" />
          <h2 className="text-[20px] font-bold leading-[28px] text-[#1E2235]">
            Sedang menyusun draf rapor…
          </h2>
          <p className="text-[14px] leading-[22px] text-[#646464]">
            Mengelompokkan {totalCatatan} catatan ke 6 aspek perkembangan. Biasanya
            selesai kurang dari 1 menit.
          </p>
        </div>
      </MobileShell>
    );
  }

  // LAYAR 4.8: Rapor diajukan / diajukan ulang
  if (justSubmitted || rapor.status === "diajukan") {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center px-[24px] text-center gap-[14px]">
          <div className="size-[80px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
            <Send className="size-[32px] text-[#4E61F6]" />
          </div>
          <h1 className="text-[20px] font-bold leading-[28px] text-[#1E2235]">
            {rapor.catatanKepala ? "Rapor diajukan ulang" : "Rapor berhasil diajukan"}
          </h1>
          <p className="text-[14px] leading-[22px] text-[#6B7085] max-w-[300px]">
            Kepala PAUD akan menerima notifikasi untuk meninjau draf rapor. Status
            rapor bisa dipantau di menu Rapor.
          </p>
          <div className="flex flex-col gap-[12px] w-full pt-[8px]">
            <Link href="/rapor" className="block w-full">
              <Button type="button">Lihat Daftar Rapor</Button>
            </Link>
            <Link
              href="/beranda"
              className="inline-flex items-center justify-center h-[40px] w-full rounded-[12px] text-[14px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE]/60"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </MobileShell>
    );
  }

  // LAYAR 4.6: Data belum cukup untuk draf
  if (rapor.status === "data_kurang") {
    return (
      <MobileShell>
        <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
          <Link
            href="/rapor"
            aria-label="Kembali"
            className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0"
          >
            <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
          </Link>
          <div>
            <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
              Susun Draf Rapor
            </h1>
            <p className="text-[14px] text-[#646464]">
              {anak.nama} · Semester {rapor.semester}
            </p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[24px] flex flex-col gap-[14px]">
          <Alert
            title="Data belum cukup untuk menyusun draf"
            description="Lengkapi minimal 1 catatan observasi, anekdot, atau hasil karya untuk anak ini terlebih dahulu."
          />

          <h2 className="text-[16px] font-semibold text-[#0E0E0E]">
            Catatan yang dapat ditambahkan
          </h2>

          <div className="flex flex-col gap-[10px]">
            {[
              {
                label: "Observasi Kegiatan",
                desc: `${rapor.observasiCount} observasi tercatat`,
                href: `/observasi/catat?anak=${anak.id}`,
              },
              {
                label: "Catatan Anekdot",
                desc: `${rapor.anekdotCount} anekdot tercatat`,
                href: "/catatan/anekdot/tambah",
              },
              {
                label: "Hasil Karya Anak",
                desc: `${rapor.karyaCount} karya terunggah`,
                href: "/catatan/karya/unggah",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex items-center justify-between gap-[12px]"
              >
                <div>
                  <p className="text-[16px] font-semibold text-[#0E0E0E]">
                    {item.label}
                  </p>
                  <p className="text-[12px] text-[#646464]">{item.desc}</p>
                </div>
                <Link
                  href={item.href}
                  className="h-[34px] px-[14px] rounded-[10px] bg-[#4E61F6] text-white text-[13px] font-semibold inline-flex items-center justify-center"
                >
                  Catat
                </Link>
              </div>
            ))}
          </div>
        </div>

        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
          <Button type="button" disabled>
            Susun Draf Otomatis
          </Button>
        </footer>
      </MobileShell>
    );
  }

  // LAYAR 4.2: Cek sumber data rapor
  if (rapor.status === "siap_disusun") {
    return (
      <MobileShell>
        <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
          <Link
            href="/rapor"
            aria-label="Kembali"
            className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0"
          >
            <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
          </Link>
          <div>
            <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
              Susun Draf Rapor
            </h1>
            <p className="text-[14px] text-[#646464]">
              {anak.nama} · Semester {rapor.semester}
            </p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-[20px] pt-[8px] pb-[24px] flex flex-col gap-[14px]">
          <h2 className="text-[16px] font-semibold text-[#0E0E0E]">
            Sumber data yang dipakai
          </h2>

          <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[14px]">
            {[
              {
                icon: "/icons/clipboard-check.svg",
                label: "Hasil observasi",
                count: `${rapor.observasiCount} catatan`,
              },
              {
                icon: "/icons/chat-bubble.svg",
                label: "Catatan anekdot",
                count: `${rapor.anekdotCount} catatan`,
              },
              {
                icon: "/icons/media-image.svg",
                label: "Hasil karya",
                count: `${rapor.karyaCount} dokumentasi`,
              },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-[12px]">
                <div className="size-[36px] rounded-[10px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
                  <img src={row.icon} alt="" width={20} height={20} />
                </div>
                <span className="flex-1 text-[15px] font-medium text-[#1E2235]">
                  {row.label}
                </span>
                <span className="text-[13px] text-[#646464]">{row.count}</span>
                <img src="/icons/check-circle.svg" alt="" width={20} height={20} />
              </div>
            ))}
          </section>

          <h2 className="text-[16px] font-semibold text-[#0E0E0E]">
            Aspek perkembangan
          </h2>

          <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[10px]">
            {ASPEK_LIST.map((aspek) => (
              <div key={aspek} className="flex items-center gap-[10px]">
                <img src="/icons/check-circle.svg" alt="" width={18} height={18} />
                <span className="text-[14px] text-[#1E2235]">{aspek}</span>
              </div>
            ))}
          </section>

          <div className="rounded-[12px] bg-[#EEF0FE] p-[14px] flex items-start gap-[10px]">
            <Info className="size-[18px] text-[#4E61F6] shrink-0 mt-[2px]" />
            <p className="text-[13px] leading-[18px] text-[#1E2235]">
              Draf disusun dari templat narasi sesuai capaian. Hasilnya tetap bisa
              disunting sebelum diajukan.
            </p>
          </div>
        </div>

        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
          <Button type="button" onClick={handleGenerateDraft}>
            Susun Draf Otomatis
          </Button>
        </footer>
      </MobileShell>
    );
  }

  // LAYAR 4.9 (Disetujui) & 4.14 (Terkunci)
  if (rapor.status === "disetujui") {
    return (
      <MobileShell>
        <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
          <Link
            href="/rapor"
            aria-label="Kembali"
            className="size-[24px] flex items-center justify-center shrink-0"
          >
            <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
              Rapor {anak.nama}
            </h1>
            <p className="text-[12px] text-[#6B7085]">
              Semester {rapor.semester} · 2026/2027
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowLockedView((prev) => !prev)}
            className="h-[30px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center gap-[4px] cursor-pointer"
          >
            <Lock className="size-[13px]" />
            <span>{showLockedView ? "Status" : "Isi"}</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-[20px] pt-[6px] pb-[24px] flex flex-col gap-[16px]">
          {shareToast ? (
            <div className="rounded-[12px] bg-[#E7F6EE] border border-[#43B75D] px-[14px] py-[10px] text-[13px] font-medium text-[#131927]">
              {shareToast}
            </div>
          ) : null}

          {showLockedView ? (
            <>
              <div className="rounded-[12px] border-[1.5px] border-[#4E61F6]/40 bg-[#EEF0FE] p-[16px] flex items-start gap-[12px]">
                <Lock className="size-[20px] text-[#4E61F6] shrink-0 mt-[2px]" />
                <div className="flex flex-col gap-[4px]">
                  <p className="text-[15px] font-semibold text-[#131927]">
                    Rapor sudah disetujui dan dikunci
                  </p>
                  <p className="text-[13px] leading-[18px] text-[#6B7085]">
                    Perubahan tidak dapat dilakukan langsung. Ajukan permintaan buka
                    kunci ke Kepala PAUD jika diperlukan.
                  </p>
                </div>
              </div>

              {rapor.detailAspek.map((aspek) => (
                <section
                  key={aspek.aspek}
                  className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[8px]"
                >
                  <div className="flex items-center justify-between gap-[8px]">
                    <p className="text-[15px] font-semibold text-[#1E2235]">
                      {aspek.aspek}
                    </p>
                    <span className="h-[24px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                      {aspek.capaian}
                    </span>
                  </div>
                  <p className="text-[14px] leading-[20px] text-[#646464]">
                    {aspek.narasi}
                  </p>
                </section>
              ))}
            </>
          ) : (
            <>
              {/* Kartu Status Disetujui 4.9 */}
              <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[12px]">
                <div className="flex items-center gap-[12px]">
                  <div className="size-[40px] rounded-full bg-[#4E61F6] text-white text-[16px] font-semibold flex items-center justify-center shrink-0">
                    {anak.inisial}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] font-semibold text-[#1E2235]">
                      {anak.nama}
                    </p>
                    <p className="text-[12px] text-[#6B7085]">{anak.kelas}</p>
                  </div>
                  <span className="h-[28px] px-[12px] rounded-[8px] bg-[#E7F6EE] text-[#2B8A44] text-[12px] font-semibold inline-flex items-center">
                    Disetujui
                  </span>
                </div>

                {[
                  {
                    label: "Disetujui oleh",
                    value: rapor.disetujuiOleh ?? "Kepala PAUD RW 06",
                  },
                  {
                    label: "Tanggal",
                    value: rapor.tanggalDisetujui ?? "Telah disetujui",
                  },
                  { label: "Format", value: "PDF Resmi" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between text-[14px]"
                  >
                    <span className="text-[#6B7085]">{row.label}</span>
                    <span className="font-semibold text-[#1E2235]">
                      {row.value}
                    </span>
                  </div>
                ))}
              </section>

              <h2 className="text-[16px] font-semibold text-[#1E2235]">Riwayat</h2>

              <div className="flex flex-col gap-[10px]">
                {[
                  {
                    title: "Disetujui Kepala PAUD",
                    time: rapor.tanggalDisetujui ?? "Selesai",
                  },
                  {
                    title: "Draf rapor disusun guru mengajar",
                    time: `Semester ${rapor.semester}`,
                  },
                ].map((step) => (
                  <div
                    key={step.title}
                    className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px]"
                  >
                    <div className="size-[36px] rounded-[10px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
                      <img src="/icons/check-circle.svg" alt="" width={18} height={18} />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-[#1E2235]">
                        {step.title}
                      </p>
                      <p className="text-[12px] text-[#6B7085]">{step.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px] flex flex-col gap-[10px]">
          <Link href={`/rapor/${anak.id}/pdf?from=guru`} className="block w-full">
            <Button type="button">Pratinjau &amp; Unduh PDF</Button>
          </Link>
          <Button type="button" variant="ghost" onClick={handleShareParent}>
            Bagikan ke Orang Tua
          </Button>
        </footer>
      </MobileShell>
    );
  }

  // LAYAR 4.4 (Periksa & Sunting Draf) & 4.7 (Perbaiki sesuai catatan revisi)
  return (
    <MobileShell>
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
        <button
          type="button"
          onClick={() => router.push("/rapor")}
          aria-label="Kembali"
          className="size-[40px] rounded-full bg-white border border-[#E6E8EE] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={20} height={20} />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#0E0E0E]">
            Draf Rapor
          </h1>
          <p className="text-[14px] text-[#646464]">
            {anak.nama} · Semester {rapor.semester}
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[6px] pb-[24px] flex flex-col gap-[14px]">
        {/* Badge status & autosave */}
        <div className="flex items-center gap-[10px]">
          <span className="h-[26px] px-[10px] rounded-[8px] bg-[#E6F4FF] text-[#0095FF] text-[12px] font-semibold inline-flex items-center">
            {rapor.status === "revisi" ? "Perlu revisi" : "Draf"}
          </span>
          <span className="text-[12px] text-[#6B7085]">
            Disimpan otomatis · {rapor.savedAtLabel}
          </span>
        </div>

        {/* Layar 4.7 Alert Catatan Revisi Kepala PAUD */}
        {rapor.catatanKepala ? (
          <div className="rounded-[12px] border-[1.5px] border-[#FFAA00] bg-[#FFF7E6] p-[14px] flex items-start gap-[12px]">
            <img
              src="/icons/warning-amber.svg"
              alt=""
              width={22}
              height={22}
              className="shrink-0"
            />
            <div className="flex flex-col gap-[4px]">
              <p className="text-[14px] font-semibold text-[#131927]">
                Catatan revisi dari Kepala PAUD
              </p>
              <p className="text-[13px] leading-[18px] text-[#6D717F]">
                {rapor.catatanKepala}
              </p>
            </div>
          </div>
        ) : null}

        {/* Kartu Narasi per Aspek */}
        {rapor.detailAspek.map((item, idx) => {
          const isEditing = editingIndex === idx;
          return (
            <section
              key={item.aspek}
              className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[10px]"
            >
              <div className="flex items-center justify-between gap-[8px]">
                <h2 className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E]">
                  {item.aspek}
                </h2>
                <span className="h-[26px] px-[10px] rounded-[8px] bg-[#EEF0FE] text-[#4E61F6] text-[12px] font-semibold inline-flex items-center">
                  {item.capaian}
                </span>
              </div>

              {isEditing ? (
                <div className="flex flex-col gap-[10px]">
                  <textarea
                    rows={4}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    className="w-full rounded-[10px] border-[1.5px] border-[#4E61F6] p-[10px] text-[14px] leading-[20px] text-[#1E2235] focus:outline-none"
                  />
                  <div className="flex justify-end gap-[8px]">
                    <button
                      type="button"
                      onClick={() => setEditingIndex(null)}
                      className="h-[34px] px-[12px] rounded-[8px] border border-[#E5E7EA] text-[13px] font-semibold text-[#646464] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveAspek(idx)}
                      className="h-[34px] px-[14px] rounded-[8px] bg-[#4E61F6] text-[13px] font-semibold text-white cursor-pointer"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-[14px] leading-[22px] text-[#1E2235]">
                    {item.narasi}
                  </p>
                  {item.revisedNote ? (
                    <p className="text-[12px] font-medium text-[#2B8A44]">
                      {item.revisedNote}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingIndex(idx);
                      setDraftText(item.narasi);
                    }}
                    className="inline-flex items-center gap-[6px] text-[14px] font-semibold text-[#4E61F6] hover:underline w-fit cursor-pointer"
                  >
                    <Pencil className="size-[15px]" />
                    <span>Sunting narasi</span>
                  </button>
                </>
              )}
            </section>
          );
        })}
      </div>

      {/* Footer Ajukan Tinjauan */}
      <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px]">
        <Button type="button" onClick={() => setShowSubmitConfirm(true)}>
          {rapor.status === "revisi"
            ? "Ajukan Ulang ke Kepala PAUD"
            : "Ajukan Tinjauan"}
        </Button>
      </footer>

      {/* Layar 4.5 PopUp Konfirmasi Ajukan Tinjauan */}
      {showSubmitConfirm ? (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center px-[20px] bg-[rgba(14,16,32,0.45)]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full rounded-[20px] bg-white p-[20px] flex flex-col gap-[12px]">
            <h3 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
              Ajukan rapor ke Kepala PAUD?
            </h3>
            <p className="text-[14px] leading-[20px] text-[#6B7085]">
              Rapor {anak.nama} akan dikirim ke Kepala PAUD untuk ditinjau. Selama
              proses tinjauan, draf tidak bisa diubah.
            </p>
            <div className="flex flex-col gap-[10px] pt-[4px]">
              <Button type="button" onClick={handleConfirmSubmit}>
                Ya, Ajukan Tinjauan
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSubmitConfirm(false)}
              >
                Periksa Lagi
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </MobileShell>
  );
}

export default function DetailRaporPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat rapor...
          </div>
        </MobileShell>
      }
    >
      <DetailRaporContent />
    </Suspense>
  );
}
