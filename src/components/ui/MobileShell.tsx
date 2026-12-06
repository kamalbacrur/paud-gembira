import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SessionGuard } from "@/components/auth/SessionGuard";

interface MobileShellProps {
  children: ReactNode;
  className?: string;
}

export function MobileShell({ children, className = "" }: MobileShellProps) {
  return (
    <div className="min-h-dvh w-full bg-[#ECEEF4] sm:py-6 flex justify-center items-stretch sm:items-center print:min-h-0 print:py-0 print:bg-white print:block">
      <SessionGuard />
      <main
        data-slot="mobile-shell"
        className={cn(
          "relative w-full max-w-[430px] min-h-dvh sm:min-h-[844px] sm:max-h-[900px] bg-background sm:rounded-[32px] sm:shadow-[0_12px_40px_rgba(14,16,32,0.08)] sm:border sm:border-border flex flex-col overflow-hidden print:block print:max-w-none print:min-h-0 print:max-h-none print:rounded-none print:shadow-none print:border-none print:bg-white print:overflow-visible",
          className
        )}
      >
        {children}
      </main>
    </div>
  );
}
