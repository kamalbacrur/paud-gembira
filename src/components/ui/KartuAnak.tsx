import { ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface KartuAnakProps {
  inisial: string;
  nama: string;
  keterangan: string;
  onClick?: () => void;
}

export function KartuAnak({
  inisial,
  nama,
  keterangan,
  onClick,
}: KartuAnakProps) {
  const content = (
    <>
      <Avatar className="size-10 shrink-0">
        <AvatarFallback className="bg-primary text-primary-foreground text-[15px] font-semibold">
          {inisial}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0 flex flex-col gap-0.5 text-left">
        <p className="text-[16px] font-semibold leading-[24px] text-foreground truncate">
          {nama}
        </p>
        <p className="text-[14px] leading-[20px] text-[#646464] truncate">
          {keterangan}
        </p>
      </div>
      <ChevronRight className="size-5 shrink-0 text-[#9EA2AE]" />
    </>
  );

  const baseClass =
    "w-full bg-card border border-border rounded-[16px] pl-4 pr-3 py-3.5 flex items-center gap-3 shadow-2xs transition-all";

  if (onClick) {
    return (
      <button
        type="button"
        data-slot="kartu-anak"
        onClick={onClick}
        className={cn(
          baseClass,
          "hover:border-primary/50 hover:shadow-xs active:bg-background cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-slot="kartu-anak" className={baseClass}>
      {content}
    </div>
  );
}
