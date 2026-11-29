"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { MobileShell } from "@/components/ui/MobileShell";
import {
  findAnakById,
  loadAnekdotList,
  loadKaryaList,
  loadObservasiList,
  type AnakItem,
  type AnekdotItem,
  type HasilKaryaItem,
  type ObservasiItem,
} from "@/lib/data/guruStore";
import { hydrateGuruDataFromSupabase } from "@/lib/supabase/syncService";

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
  const jenisKelaminLabel =
    anak.jenisKelamin === "L"
      ? "Laki-laki"
      : anak.jenisKelamin === "P"
        ? "Perempuan"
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
        <div className="flex flex-col items-center text-center gap-[6px]">
          <div className="size-[64px] rounded-full bg-[#4E61F6] text-white text-[24px] font-semibold flex items-center justify-center">
            {anak.inisial}
          </div>
          <h2 className="text-[22px] font-bold leading-[30px] text-[#1E2235]">
            {anak.nama}
          </h2>
          <p className="text-[14px] text-[#6B7085]">
            {anak.kelas} · {isIncomplete ? "usia belum diketahui" : anak.usia}
          </p>
        </div>

        {/* Layar 5.6 Alert Data anak belum lengkap */}
        {isIncomplete ? (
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
                Data anak belum lengkap
              </p>
              <p className="text-[13px] leading-[18px] text-[#6D717F]">
                Tanggal lahir belum diisi oleh Operator PAUD. Catatan tetap bisa
                dibuat seperti biasa.
              </p>
            </div>
          </div>
        ) : null}

        {/* Tab Ringkasan | Catatan | Karya */}
        <div className="grid grid-cols-3 gap-[6px] p-[4px] rounded-[12px] bg-[#ECEEF4]">
          {(
            [
              { id: "ringkasan", label: "Ringkasan" },
              { id: "catatan", label: "Catatan" },
              { id: "karya", label: "Karya" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-[34px] rounded-[9px] text-[13px] font-semibold transition-colors cursor-pointer ${
                tab === t.id
                  ? "bg-white text-[#4E61F6] shadow-[0_1px_3px_rgba(14,16,32,0.08)]"
                  : "text-[#6B7085]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB RINGKASAN */}
        {tab === "ringkasan" ? (
          <>
            <section className="bg-white border border-[#E6E8EE] rounded-[16px] p-[16px] flex flex-col gap-[12px]">
              {[
                {
                  label: "Nomor Induk",
                  value: anak.nomorInduk ?? "-",
                  muted: false,
                },
                {
                  label: "Tanggal lahir",
                  value: anak.tanggalLahir ?? "Belum diisi",
                  muted: !anak.tanggalLahir,
                },
                { label: "Jenis kelamin", value: jenisKelaminLabel, muted: false },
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
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between text-[14px]"
                >
                  <span className="text-[#6B7085]">{row.label}</span>
                  <span
                    className={`font-semibold ${
                      row.muted ? "text-[#EE443F]" : "text-[#1E2235]"
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </section>

            <section className="rounded-[12px] bg-white border border-[#E6E8EE] p-[14px] flex flex-col gap-[4px]">
              <p className="text-[12px] font-semibold text-[#6B7085]">
                Alamat / Catatan khusus
              </p>
              <p className="text-[14px] leading-[20px] text-[#1E2235]">
                {anak.alamat?.trim() || "Tidak ada catatan khusus."}
              </p>
            </section>

            <div className="grid grid-cols-3 gap-[10px]">
              {[
                { count: observasi.length, label: "Observasi" },
                { count: anekdot.length, label: "Anekdot" },
                { count: karya.length, label: "Karya" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] text-center flex flex-col gap-[2px]"
                >
                  <p className="text-[20px] font-bold text-[#1E2235]">
                    {stat.count}
                  </p>
                  <p className="text-[12px] text-[#6B7085]">{stat.label}</p>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {/* TAB CATATAN */}
        {tab === "catatan" ? (
          <div className="flex flex-col gap-[10px]">
            <p className="text-[12px] font-semibold text-[#6B7085]">Observasi</p>
            {observasi.length === 0 ? (
              <p className="text-[13px] text-[#6B7085]">
                Belum ada catatan observasi untuk {anak.nama}.
              </p>
            ) : (
              observasi.map((obs) => (
                <div
                  key={obs.id}
                  className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px]"
                >
                  <div className="size-[40px] rounded-[10px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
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
                    <p className="text-[12px] text-[#6B7085] truncate">
                      {obs.catatan || `Tercatat pukul ${obs.createdAt}`}
                    </p>
                  </div>
                </div>
              ))
            )}

            <p className="text-[12px] font-semibold text-[#6B7085] pt-[4px]">
              Catatan Anekdot
            </p>
            {anekdot.length === 0 ? (
              <p className="text-[13px] text-[#6B7085]">
                Belum ada catatan anekdot untuk {anak.nama}.
              </p>
            ) : (
              anekdot.map((ank) => (
                <Link
                  key={ank.id}
                  href={`/catatan/anekdot/${ank.id}`}
                  className="bg-white border border-[#E6E8EE] rounded-[14px] p-[14px] flex items-center gap-[12px] hover:border-[#4E61F6]/50"
                >
                  <div className="size-[40px] rounded-[10px] bg-[#EEF0FE] flex items-center justify-center shrink-0">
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
                    <p className="text-[12px] text-[#6B7085] truncate">
                      {ank.waktuLabel}
                    </p>
                  </div>
                  <img
                    src="/icons/nav-arrow-right.svg"
                    alt=""
                    width={18}
                    height={18}
                  />
                </Link>
              ))
            )}
          </div>
        ) : null}

        {/* TAB KARYA */}
        {tab === "karya" ? (
          karya.length === 0 ? (
            <div className="bg-white border border-[#E6E8EE] rounded-[16px] p-[24px] text-center text-[14px] text-[#6B7085]">
              Belum ada dokumentasi karya untuk {anak.nama}.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-[12px]">
              {karya.map((item) => (
                <Link
                  key={item.id}
                  href={`/catatan/karya/${item.id}`}
                  className="flex flex-col gap-[6px]"
                >
                  <div className="h-[120px] rounded-[14px] bg-[#EEF0FE] border border-[#E6E8EE] flex items-center justify-center overflow-hidden">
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
                  <p className="text-[12px] text-[#6B7085]">{item.tanggalLabel}</p>
                </Link>
              ))}
            </div>
          )
        ) : null}
      </div>

      {/* Footer 2 Tombol */}
      <footer className="bg-white border-t border-[#E6E8EE] px-[20px] pt-[16px] pb-[28px] flex items-center gap-[12px]">
        <button
          type="button"
          onClick={() => router.push("/catatan/anekdot/tambah")}
          className="flex-1 h-[40px] rounded-[12px] border-[1.5px] border-[#4E61F6] text-[14px] font-semibold text-[#4E61F6] hover:bg-[#EEF0FE]/50 cursor-pointer"
        >
          Catat Anekdot
        </button>
        <button
          type="button"
          onClick={() => router.push(`/observasi/catat?anak=${anak.id}`)}
          className="flex-1 h-[40px] rounded-[12px] bg-[#4E61F6] text-[14px] font-semibold text-white hover:bg-[#3D50E0] cursor-pointer"
        >
          Catat Observasi
        </button>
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
