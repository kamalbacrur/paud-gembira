"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MobileShell } from "@/components/ui/MobileShell";
import { BottomNav } from "@/components/ui/BottomNav";
import { KartuAnak } from "@/components/ui/KartuAnak";
import { Button } from "@/components/ui/Button";
import {
  loadAnakList,
  loadObservasiList,
  type AnakItem,
} from "@/lib/data/guruStore";
import { hydrateGuruDataFromSupabase } from "@/lib/supabase/syncService";
import {
  loadActiveUserProfile,
  refreshActiveUserProfileFromSupabase,
} from "@/lib/auth/sessionProfile";

export default function DaftarAnakPage() {
  const router = useRouter();
  const [anakList, setAnakList] = useState<AnakItem[]>(() => loadAnakList());
  const [searchQuery, setSearchQuery] = useState("");
  const [tab, setTab] = useState<"semua" | "belum">("semua");
  const [observedIds, setObservedIds] = useState<Set<number>>(
    () => new Set(loadObservasiList().map((o) => o.anakId))
  );
  const [profile, setProfile] = useState(() => loadActiveUserProfile("guru"));

  useEffect(() => {
    refreshActiveUserProfileFromSupabase()
      .then((fresh) => {
        if (fresh) setProfile(fresh);
      })
      .catch(() => {});

    hydrateGuruDataFromSupabase()
      .then((ok) => {
        if (ok) {
          setAnakList(loadAnakList());
          setObservedIds(new Set(loadObservasiList().map((o) => o.anakId)));
        }
      })
      .catch(() => {});
  }, []);

  const belumList = anakList.filter((a) => !observedIds.has(a.id));
  const baseList = tab === "semua" ? anakList : belumList;

  const q = searchQuery.trim().toLowerCase();
  const filtered = baseList.filter((a) =>
    q ? a.nama.toLowerCase().includes(q) : true
  );

  return (
    <MobileShell>
      {/* Header 5.1 */}
      <header className="flex items-center gap-[12px] px-[20px] pt-[16px] pb-[10px]">
        <Link
          href="/beranda"
          aria-label="Kembali"
          className="size-[24px] flex items-center justify-center shrink-0"
        >
          <img src="/icons/nav-arrow-left.svg" alt="" width={24} height={24} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
            Anak di {profile.kelas}
          </h1>
          <p className="text-[12px] leading-[16px] text-[#6B7085]">
            {anakList.length} anak · Guru mengajar: {profile.nama}
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-[20px] pt-[6px] pb-[24px] flex flex-col gap-[14px]">
        {/* Input Cari Nama Anak */}
        <div className="flex items-center gap-[10px] rounded-[12px] border-[1.5px] border-[#E5E7EA] bg-white px-[12px] py-[11px] focus-within:border-[#4E61F6]">
          <img src="/icons/search.svg" alt="" width={20} height={20} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama anak..."
            className="flex-1 text-[15px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none"
          />
        </div>

        {/* Tab Semua | Belum diobservasi */}
        <div className="inline-flex gap-[8px]">
          <button
            type="button"
            onClick={() => setTab("semua")}
            className={`h-[38px] px-[14px] rounded-[12px] text-[13px] font-semibold transition-colors cursor-pointer ${
              tab === "semua"
                ? "bg-[#4E61F6] text-white"
                : "bg-white border border-[#E6E8EE] text-[#646464]"
            }`}
          >
            Semua ({anakList.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("belum")}
            className={`h-[38px] px-[14px] rounded-[12px] text-[13px] font-semibold transition-colors cursor-pointer ${
              tab === "belum"
                ? "bg-[#4E61F6] text-white"
                : "bg-white border border-[#E6E8EE] text-[#646464]"
            }`}
          >
            Belum diobservasi ({belumList.length})
          </button>
        </div>

        {/* Daftar Anak atau Empty State 5.4 */}
        {filtered.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-[12px] py-[40px]">
            <div className="size-[80px] rounded-full bg-[#EEF0FE] flex items-center justify-center">
              <img src="/icons/search.svg" alt="" width={32} height={32} />
            </div>
            <h2 className="text-[18px] font-semibold leading-[26px] text-[#1E2235]">
              {searchQuery.trim()
                ? `Tidak ada anak bernama “${searchQuery}”`
                : "Belum ada data anak"}
            </h2>
            <p className="text-[14px] leading-[20px] text-[#6B7085] max-w-[300px]">
              {searchQuery.trim()
                ? "Periksa ejaan nama. Jika anak baru saja mendaftar, datanya akan muncul setelah ditambahkan Operator PAUD."
                : "Data anak akan muncul otomatis setelah ditambahkan oleh Operator PAUD di CMS."}
            </p>
            {searchQuery.trim() ? (
              <div className="pt-[4px]">
                <Button
                  type="button"
                  variant="outline"
                  fullWidth={false}
                  onClick={() => setSearchQuery("")}
                >
                  Hapus Pencarian
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-[10px]">
            {filtered.map((anak) => {
              const isObserved = observedIds.has(anak.id);
              return (
                <KartuAnak
                  key={anak.id}
                  inisial={anak.inisial}
                  nama={anak.nama}
                  keterangan={`${anak.usia} · ${
                    isObserved ? "Sudah diobservasi" : "Belum diobservasi"
                  }`}
                  onClick={() => router.push(`/anak/${anak.id}`)}
                />
              );
            })}
          </div>
        )}
      </div>

      <BottomNav />
    </MobileShell>
  );
}
