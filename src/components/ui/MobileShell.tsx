import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SessionGuard } from "@/components/auth/SessionGuard";

interface MobileShellProps {
  children: ReactNode;
  className?: string;
}

export function MobileShell({ children, className = "" }: MobileShellProps) {
  return (
    <div className="h-dvh sm:min-h-dvh sm:h-auto w-full bg-[#ECEEF4] sm:py-6 flex justify-center items-stretch sm:items-center overflow-hidden sm:overflow-visible print:min-h-0 print:h-auto print:py-0 print:bg-white print:block print:overflow-visible">
      <SessionGuard />
      <main
        data-slot="mobile-shell"
        className={cn(
          "relative w-full max-w-[430px] h-dvh max-h-dvh sm:h-[844px] sm:min-h-[844px] sm:max-h-[900px] bg-background sm:rounded-[32px] sm:shadow-[0_12px_40px_rgba(14,16,32,0.08)] sm:border sm:border-border flex flex-col overflow-hidden print:block print:max-w-none print:h-auto print:min-h-0 print:max-h-none print:rounded-none print:shadow-none print:border-none print:bg-white print:overflow-visible",
          className
        )}
      >
        {children}
      </main>
    </div>
  );
}
