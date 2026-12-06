"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

export type PageSizeOption = 15 | 30 | "all";

export function paginateItems<T>(
  items: T[],
  currentPage: number,
  pageSize: PageSizeOption
): {
  paginated: T[];
  safePage: number;
  totalPages: number;
  startItem: number;
  endItem: number;
} {
  const total = items.length;
  if (total === 0) {
    return {
      paginated: [],
      safePage: 1,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
    };
  }

  if (pageSize === "all") {
    return {
      paginated: items,
      safePage: 1,
      totalPages: 1,
      startItem: 1,
      endItem: total,
    };
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, total);

  return {
    paginated: items.slice(startIdx, endIdx),
    safePage,
    totalPages,
    startItem: startIdx + 1,
    endItem: endIdx,
  };
}

function buildPageNumbers(current: number, total: number): (number | "dots")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: (number | "dots")[] = [1];
  if (current > 3) pages.push("dots");

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  if (current < total - 2) pages.push("dots");
  pages.push(total);
  return pages;
}

interface TablePaginationBarProps {
  totalItems: number;
  currentPage: number;
  pageSize: PageSizeOption;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSizeOption) => void;
  itemLabel?: string;
}

export function TablePaginationBar({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = "siswa",
}: TablePaginationBarProps) {
  if (totalItems === 0) return null;

  const totalPages =
    pageSize === "all" ? 1 : Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem =
    pageSize === "all" ? 1 : (safePage - 1) * pageSize + 1;
  const endItem =
    pageSize === "all"
      ? totalItems
      : Math.min(safePage * pageSize, totalItems);

  const pageNumbers = buildPageNumbers(safePage, totalPages);

  return (
    <div className="px-4 py-3 border-t border-[#E6E8EE] bg-[#FAFBFD]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 text-[12.5px] text-[#6B7085]">
        <span>
          Menampilkan{" "}
          <strong className="text-[#1E2235]">
            {startItem}–{endItem}
          </strong>{" "}
          dari <strong className="text-[#1E2235]">{totalItems}</strong>{" "}
          {itemLabel}
        </span>

        <div className="inline-flex items-center gap-1.5">
          <span className="text-[12px] text-[#6B7085] hidden xs:inline">
            Tampilkan:
          </span>
          <div className="w-[126px]">
            <NativeSelect
              aria-label="Jumlah baris per halaman"
              value={String(pageSize)}
              onChange={(e) => {
                const raw = e.target.value;
                const next: PageSizeOption =
                  raw === "all" ? "all" : Number(raw) === 30 ? 30 : 15;
                onPageSizeChange(next);
                onPageChange(1);
              }}
              className="h-8 text-[12px] py-0 pl-2.5 pr-7 rounded-[8px] bg-white"
            >
              <option value="15">15 / halaman</option>
              <option value="30">30 / halaman</option>
              <option value="all">Semua ({totalItems})</option>
            </NativeSelect>
          </div>
        </div>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-center sm:justify-end gap-1 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="h-8 px-2.5 text-[12px]"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden sm:inline">Sebelumnya</span>
          </Button>

          {pageNumbers.map((entry, idx) =>
            entry === "dots" ? (
              <span
                key={`dots-${idx}`}
                className="px-1.5 text-[12px] text-[#6B7085] select-none"
              >
                ...
              </span>
            ) : (
              <Button
                key={entry}
                type="button"
                variant={entry === safePage ? "default" : "outline"}
                size="sm"
                onClick={() => onPageChange(entry)}
                className="h-8 min-w-8 px-2 text-[12px]"
              >
                {entry}
              </Button>
            )
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="h-8 px-2.5 text-[12px]"
          >
            <span className="hidden sm:inline">Selanjutnya</span>
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
