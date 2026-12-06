"use client";

import { useEffect, useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { GuruCmsItem } from "@/lib/data/cmsStore";
import { fetchGuruCmsFromSupabase } from "@/lib/supabase/syncService";
import { getWibTime } from "@/lib/utils/wibDate";

const REMINDER_STORAGE_KEY = "pg_kepala_guru_reminders_v1";

export default function KepalaDataGuruPage() {
  const [guruList, setGuruList] = useState<GuruCmsItem[]>([]);
  const [remindedMap, setRemindedMap] = useState<Record<number, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<number, string>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    fetchGuruCmsFromSupabase()
      .then((rows) => setGuruList(rows))
      .catch(() => {});
  }, []);

  const handleRemind = (guru: GuruCmsItem) => {
    const timeStr = getWibTime(new Date()) || "Baru saja";
    const next = { ...remindedMap, [guru.id]: `${timeStr} WIB` };
    setRemindedMap(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
    }
  };

  return (
    <DesktopShell
      role="kepala"
      title="Data Guru & Progres Pengumpulan"
      subtitle="Pantau kelengkapan observasi, kelas mengajar, status akun, dan pengajuan rapor setiap guru."
    >
      <Card className="rounded-[16px] p-0 gap-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Guru</TableHead>
              <TableHead>Guru Mengajar (Kelas)</TableHead>
              <TableHead>Status Akun</TableHead>
              <TableHead>Progres Observasi Kelas</TableHead>
              <TableHead>Rapor Diajukan</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {guruList.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 px-5 text-center text-muted-foreground"
                >
                  Belum ada data guru tersinkron. Pastikan Operator sudah menambahkan guru.
                </TableCell>
              </TableRow>
            ) : (
              guruList.map((guru) => {
                const remindedAt = remindedMap[guru.id];
                return (
                  <TableRow key={guru.id}>
                    <TableCell>
                      <p className="font-semibold text-[#1E2235]">{guru.nama}</p>
                      <p className="text-[12px] text-muted-foreground">
                        {guru.nip && guru.nip !== "-"
                          ? `No. UKG: ${guru.nip}`
                          : guru.noTelepon !== "-"
                            ? guru.noTelepon
                            : "Guru PAUD"}
                      </p>
                    </TableCell>
                    <TableCell>
                      {guru.kelasNames.length === 0 ? (
                        <span className="text-[13px] text-muted-foreground">
                          Belum ditentukan
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {guru.kelasNames.map((namaKls) => (
                            <Badge
                              key={namaKls}
                              variant="secondary"
                              className="rounded-[8px]"
                            >
                              {namaKls}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={guru.statusAktif ? "success" : "destructive"}
                        className="rounded-[8px]"
                      >
                        {guru.statusAktif ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[#646464]">
                      {guru.progresObservasi}
                    </TableCell>
                    <TableCell className="font-semibold text-primary">
                      {guru.raporDiajukan}/{guru.totalAnak} rapor
                    </TableCell>
                    <TableCell className="text-right">
                      {remindedAt ? (
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2B8A44]">
                          <CheckCircle2 className="size-3.5" />
                          Terkirim ({remindedAt})
                        </span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!guru.statusAktif}
                          onClick={() => handleRemind(guru)}
                          className="border-primary text-primary hover:bg-secondary/60"
                        >
                          <BellRing className="size-3.5" />
                          <span>Kirim Pengingat</span>
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </DesktopShell>
  );
}
