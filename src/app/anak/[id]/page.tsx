"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { MobileShell } from "@/components/ui/MobileShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  findAnakById,
  loadAnekdotList,
  loadKaryaList,
  loadObservasiList,
  normalizeJenisKelamin,
  type AnakItem,
  type AnekdotItem,
  type HasilKaryaItem,
  type ObservasiItem,
} from "@/lib/data/guruStore";
import { hydrateGuruDataFromSupabase } from "@/lib/supabase/syncService";
import { formatIsoDateLongNoDay } from "@/lib/utils/wibDate";

function ProfilAnakContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const anakId = Number(params.id);

  const [tab, setTab] = useState<"ringkasan" | "catatan" | "karya">("ringkasan");
  const [anak, setAnak] = useState<AnakItem>(() => findAnakById(anakId));
  const [observasi, setObservasi] = useState<ObservasiItem[]>(() =>
    loadObservasiList().filter((o) => o.anakId === anakId)
  );
  const [anekdot, setAnekdot] = useState<AnekdotItem[]>(() =>
    loadAnekdotList().filter((a) => a.anakId === anakId)
  );
  const [karya, setKarya] = useState<HasilKaryaItem[]>(() =>
    loadKaryaList().filter((k) => k.anakId === anakId)
  );

  useEffect(() => {
    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          setAnak(findAnakById(anakId));
          setObservasi(loadObservasiList().filter((o) => o.anakId === anakId));
          setAnekdot(loadAnekdotList().filter((a) => a.anakId === anakId));
          setKarya(loadKaryaList().filter((k) => k.anakId === anakId));
        }
      })
      .catch(() => {});
  }, [anakId]);

  const isIncomplete = !anak.tanggalLahir;
  const jenisKelaminLabel = anak.jenisKelamin
    ? normalizeJenisKelamin(anak.jenisKelamin)
    : "-";

  return (
    <MobileShell>
      {/* Header 5.2 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
        <Link
          href="/anak"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <h1 className="flex-1 text-[18px] font-semibold leading-[26px] text-[#1E2235]">
          Profil Anak
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[6px] pb-[24px] flex flex-col gap-[16px]">
        {/* Avatar & Nama */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <Avatar className="size-16">
            <AvatarFallback className="bg-primary text-primary-foreground text-[22px] font-semibold">
              {anak.inisial}
            </AvatarFallback>
          </Avatar>
          <h2 className="text-[22px] font-bold leading-[30px] text-[#1E2235]">
            {anak.nama}
          </h2>
          <p className="text-[14px] text-muted-foreground">
            {anak.kelas} · {isIncomplete ? "usia belum diketahui" : anak.usia}
          </p>
        </div>

        {/* Layar 5.6 Alert Data anak belum lengkap */}
        {isIncomplete ? (
          <Alert variant="warning">
            <AlertTriangle className="size-5" />
            <AlertTitle>Data anak belum lengkap</AlertTitle>
            <AlertDescription>
              Tanggal lahir belum diisi oleh Operator PAUD. Catatan tetap bisa
              dibuat seperti biasa.
            </AlertDescription>
          </Alert>
        ) : null}

        {/* Tab Ringkasan | Catatan | Karya berbasis Tabs shadcn/ui */}
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "ringkasan" | "catatan" | "karya")}
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
            <TabsTrigger value="catatan">Catatan</TabsTrigger>
            <TabsTrigger value="karya">Karya</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* TAB RINGKASAN */}
        {tab === "ringkasan" ? (
          <>
            <Card className="rounded-[16px] p-4 gap-3">
              {[
                {
                  label: "NISN",
                  value: anak.nomorInduk ?? "-",
                  muted: false,
                },
                ...(anak.namaPanggilan
                  ? [
                      {
                        label: "Nama panggilan",
                        value: anak.namaPanggilan,
                        muted: false,
                      },
                    ]
                  : []),
                {
                  label: "Tempat, tgl lahir",
                  value: (() => {
                    const dobLong = anak.tanggalLahir
                      ? formatIsoDateLongNoDay(anak.tanggalLahir) ||
                        anak.tanggalLahir
                      : "";
                    if (anak.tempatLahir && dobLong) {
                      return `${anak.tempatLahir}, ${dobLong}`;
                    }
                    return dobLong || anak.tempatLahir || "Belum diisi";
                  })(),
                  muted: !anak.tanggalLahir,
                },
                { label: "Jenis kelamin", value: jenisKelaminLabel, muted: false },
                {
                  label: "Agama",
                  value: anak.agama || "Islam",
                  muted: false,
                },
                ...(anak.anakKe
                  ? [
                      {
                        label: "Anak ke",
                        value: anak.anakKe,
                        muted: false,
                      },
                    ]
                  : []),
                {
                  label: "Orang tua/wali",
                  value: anak.namaOrangTua ?? "-",
                  muted: false,
                },
                {
                  label: "No. HP orang tua",
                  value: anak.noTeleponOrtu ?? "-",
                  muted: false,
                },
                ...(anak.pekerjaanAyah
                  ? [
                      {
                        label: "Pekerjaan ayah",
                        value: anak.pekerjaanAyah,
                        muted: false,
                      },
                    ]
                  : []),
                ...(anak.pekerjaanIbu
                  ? [
                      {
                        label: "Pekerjaan ibu",
                        value: anak.pekerjaanIbu,
                        muted: false,
                      },
                    ]
                  : []),
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 text-[14px]"
                >
                  <span className="text-muted-foreground shrink-0">{row.label}</span>
                  <span
                    className={`font-semibold text-right ${
                      row.muted ? "text-destructive" : "text-[#1E2235]"
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
              {anak.alamat ? (
                <div className="pt-2 border-t border-border flex flex-col gap-1 text-[13.5px]">
                  <span className="text-muted-foreground">Alamat orang tua/wali</span>
                  <span className="font-medium text-[#1E2235] leading-relaxed">
                    {anak.alamat}
                  </span>
                </div>
              ) : null}
            </Card>

            <Card className="rounded-[12px] p-3.5 gap-1">
              <p className="text-[12px] font-semibold text-muted-foreground">
                Alamat / Catatan khusus
              </p>
              <p className="text-[14px] leading-[20px] text-[#1E2235]">
                {anak.alamat?.trim() || "Tidak ada catatan khusus."}
              </p>
            </Card>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { count: observasi.length, label: "Observasi" },
                { count: anekdot.length, label: "Anekdot" },
                { count: karya.length, label: "Karya" },
              ].map((stat) => (
                <Card
                  key={stat.label}
                  className="rounded-[14px] p-3.5 text-center gap-0.5"
                >
                  <p className="text-[20px] font-bold text-[#1E2235]">
                    {stat.count}
                  </p>
                  <p className="text-[12px] text-muted-foreground">{stat.label}</p>
                </Card>
              ))}
            </div>
          </>
        ) : null}

        {/* TAB CATATAN */}
        {tab === "catatan" ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-[12px] font-semibold text-muted-foreground">Observasi</p>
            {observasi.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                Belum ada catatan observasi untuk {anak.nama}.
              </p>
            ) : (
              observasi.map((obs) => (
                <Card
                  key={obs.id}
                  className="rounded-[14px] p-3.5 flex-row items-center gap-3"
                >
                  <div className="size-10 rounded-[10px] bg-secondary flex items-center justify-center shrink-0">
                    <img
                      src="/icons/clipboard-check.svg"
                      alt=""
                      width={20}
                      height={20}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold text-[#1E2235] truncate">
                      Capaian {obs.capaian}
                    </p>
                    <p className="text-[12px] text-muted-foreground truncate">
                      {obs.catatan || `Tercatat pukul ${obs.createdAt}`}
                    </p>
                  </div>
                </Card>
              ))
            )}

            <p className="text-[12px] font-semibold text-muted-foreground pt-1">
              Catatan Anekdot
            </p>
            {anekdot.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                Belum ada catatan anekdot untuk {anak.nama}.
              </p>
            ) : (
              anekdot.map((ank) => (
                <Card
                  key={ank.id}
                  className="p-0 gap-0 rounded-[14px] hover:border-primary/50 transition-colors"
                >
                  <Link
                    href={`/catatan/anekdot/${ank.id}`}
                    className="p-3.5 flex items-center gap-3"
                  >
                    <div className="size-10 rounded-[10px] bg-secondary flex items-center justify-center shrink-0">
                      <img
                        src="/icons/chat-bubble.svg"
                        alt=""
                        width={20}
                        height={20}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-[#1E2235] truncate">
                        Anekdot · {ank.tempat}
                      </p>
                      <p className="text-[12px] text-muted-foreground truncate">
                        {ank.waktuLabel}
                      </p>
                    </div>
                    <ChevronRight className="size-4.5 text-[#9EA2AE] shrink-0" />
                  </Link>
                </Card>
              ))
            )}
          </div>
        ) : null}

        {/* TAB KARYA */}
        {tab === "karya" ? (
          karya.length === 0 ? (
            <Card className="rounded-[16px] p-6 text-center text-[14px] text-muted-foreground">
              Belum ada dokumentasi karya untuk {anak.nama}.
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {karya.map((item) => (
                <Link
                  key={item.id}
                  href={`/catatan/karya/${item.id}`}
                  className="flex flex-col gap-1.5"
                >
                  <div className="h-[120px] rounded-[14px] bg-secondary border border-border flex items-center justify-center overflow-hidden">
                    {item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={item.judulKarya}
                        className="size-full object-cover"
                      />
                    ) : (
                      <img
                        src="/icons/media-image.svg"
                        alt=""
                        width={28}
                        height={28}
                      />
                    )}
                  </div>
                  <p className="text-[13px] font-semibold text-[#1E2235] truncate">
                    {item.judulKarya}
                  </p>
                  <p className="text-[12px] text-muted-foreground">{item.tanggalLabel}</p>
                </Link>
              ))}
            </div>
          )
        ) : null}
      </div>

      {/* Footer 2 Tombol */}
      <footer className="bg-card border-t border-border px-5 pt-4 pb-7 flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={() => router.push("/catatan/anekdot/tambah")}
          className="flex-1 border-primary text-primary hover:bg-secondary/60"
        >
          Catat Anekdot
        </Button>
        <Button
          type="button"
          size="default"
          onClick={() => router.push(`/observasi/catat?anak=${anak.id}`)}
          className="flex-1"
        >
          Catat Observasi
        </Button>
      </footer>
    </MobileShell>
  );
}

export default function ProfilAnakPage() {
  return (
    <Suspense
      fallback={
        <MobileShell>
          <div className="flex-1 flex items-center justify-center text-[14px] text-[#646464]">
            Memuat profil anak...
          </div>
        </MobileShell>
      }
    >
      <ProfilAnakContent />
    </Suspense>
  );
}
