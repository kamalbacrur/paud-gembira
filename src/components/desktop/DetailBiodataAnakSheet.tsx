"use client";

import Link from "next/link";
import { CheckCircle2, FileText, Pencil } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { normalizeJenisKelamin } from "@/lib/data/guruStore";
import { formatIsoDateLongNoDay } from "@/lib/utils/wibDate";

export interface DetailBiodataAnakData {
  id: number;
  namaLengkap: string;
  namaPanggilan?: string;
  nisn?: string;
  kelas: string;
  jenisKelamin?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  agama?: string;
  anakKe?: string;
  namaOrangTua?: string;
  noTeleponOrtu?: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamat?: string;
  guruMengajar?: string;
}

interface DetailBiodataAnakSheetProps {
  anak: DetailBiodataAnakData | null;
  role: "operator" | "kepala";
  onClose: () => void;
  onEdit?: () => void;
  onReviewRapor?: () => void;
}

export function DetailBiodataAnakSheet({
  anak,
  role,
  onClose,
  onEdit,
  onReviewRapor,
}: DetailBiodataAnakSheetProps) {
  const initials = (anak?.namaLengkap ?? "")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <Sheet
      open={Boolean(anak)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="inset-0 w-screen max-w-none border-l-0 sm:inset-y-0 sm:left-auto sm:right-0 sm:w-full sm:max-w-[460px] sm:border-l p-4 sm:p-6 overflow-y-auto gap-5"
      >
        {anak ? (
          <>
            <SheetHeader className="border-b border-[#E6E8EE] pb-4 pr-8">
              <div className="flex items-center gap-3">
                <Avatar className="size-12 shrink-0">
                  <AvatarFallback className="bg-[#EEF0FE] text-[#4E61F6] font-bold text-[15px]">
                    {initials || "AN"}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <SheetTitle className="truncate">{anak.namaLengkap}</SheetTitle>
                  <SheetDescription className="sr-only">
                    Detail biodata lengkap anak didik {anak.namaLengkap}
                  </SheetDescription>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <Badge variant="secondary" className="rounded-[6px] text-[11px]">
                      NISN {anak.nisn || "-"}
                    </Badge>
                    <Badge variant="outline" className="rounded-[6px] text-[11px]">
                      {anak.kelas}
                    </Badge>
                  </div>
                </div>
              </div>
            </SheetHeader>

            <div className="flex flex-col gap-4">
              {/* Blok 1: Identitas Anak */}
              <div className="rounded-[14px] border border-[#E6E8EE] bg-[#FAFBFD] p-4 flex flex-col gap-2.5">
                <p className="text-[12px] font-bold uppercase tracking-wider text-[#4E61F6]">
                  Identitas Anak Didik
                </p>
                {[
                  { label: "NISN", value: anak.nisn || "-" },
                  { label: "Nama Lengkap", value: anak.namaLengkap || "-" },
                  { label: "Nama Panggilan", value: anak.namaPanggilan || "-" },
                  { label: "Kelas", value: anak.kelas || "-" },
                  ...(anak.guruMengajar
                    ? [{ label: "Guru Mengajar", value: anak.guruMengajar }]
                    : []),
                  {
                    label: "Jenis Kelamin",
                    value: normalizeJenisKelamin(anak.jenisKelamin),
                  },
                  { label: "Tempat Lahir", value: anak.tempatLahir || "-" },
                  {
                    label: "Tanggal Lahir",
                    value: anak.tanggalLahir
                      ? formatIsoDateLongNoDay(anak.tanggalLahir) ||
                        anak.tanggalLahir
                      : "-",
                  },
                  { label: "Agama", value: anak.agama || "Islam" },
                  { label: "Anak ke", value: anak.anakKe || "-" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between gap-3 text-[13.5px] py-0.5 border-b border-[#E6E8EE]/60 last:border-b-0"
                  >
                    <span className="text-[#6B7085] shrink-0">{item.label}</span>
                    <span className="font-semibold text-[#1E2235] text-right">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Blok 2: Data & Alamat Orang Tua / Wali */}
              <div className="rounded-[14px] border border-[#E6E8EE] bg-[#FAFBFD] p-4 flex flex-col gap-2.5">
                <p className="text-[12px] font-bold uppercase tracking-wider text-[#4E61F6]">
                  Data &amp; Alamat Orang Tua / Wali
                </p>
                {[
                  {
                    label: "Nama Orang Tua / Wali",
                    value: anak.namaOrangTua || "-",
                  },
                  { label: "No. Telepon", value: anak.noTeleponOrtu || "-" },
                  { label: "Pekerjaan Ayah", value: anak.pekerjaanAyah || "-" },
                  { label: "Pekerjaan Ibu", value: anak.pekerjaanIbu || "-" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between gap-3 text-[13.5px] py-0.5 border-b border-[#E6E8EE]/60"
                  >
                    <span className="text-[#6B7085] shrink-0">{item.label}</span>
                    <span className="font-semibold text-[#1E2235] text-right">
                      {item.value}
                    </span>
                  </div>
                ))}
                <div className="flex flex-col gap-1 pt-1 text-[13.5px]">
                  <span className="text-[#6B7085]">
                    Alamat Lengkap Orang Tua / Wali
                  </span>
                  <p className="font-medium text-[#1E2235] leading-relaxed bg-white border border-[#E6E8EE] rounded-[10px] p-3">
                    {anak.alamat || "Belum diisi"}
                  </p>
                </div>
              </div>
            </div>

            <SheetFooter className="border-t border-[#E6E8EE] pt-4 flex-col sm:flex-row gap-2">
              {role === "operator" && onEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  className="flex-1"
                  onClick={onEdit}
                >
                  <Pencil className="size-4" />
                  <span>Ubah Data</span>
                </Button>
              ) : null}

              {role === "kepala" && onReviewRapor ? (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  className="flex-1 border-primary text-primary hover:bg-secondary/60"
                  onClick={onReviewRapor}
                >
                  <CheckCircle2 className="size-4" />
                  <span>Tinjau Rapor</span>
                </Button>
              ) : null}

              <Button size="default" asChild className="flex-1">
                <Link href={`/rapor/${anak.id}/pdf?from=${role}`}>
                  <FileText className="size-4" />
                  <span>Buka Rapor PDF</span>
                </Link>
              </Button>
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
