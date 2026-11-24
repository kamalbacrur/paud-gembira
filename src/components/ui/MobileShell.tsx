import type { ReactNode } from "react";

interface MobileShellProps {
  children: ReactNode;
  className?: string;
}

export function MobileShell({ children, className = "" }: MobileShellProps) {
  return (
    <div className="min-h-dvh w-full bg-[#ECEEF4] sm:py-6 flex justify-center items-stretch sm:items-center">
      <main
        className={`relative w-full max-w-[430px] min-h-dvh sm:min-h-[844px] sm:max-h-[900px] bg-[#F7F8FA] sm:rounded-[32px] sm:shadow-[0_12px_40px_rgba(14,16,32,0.08)] sm:border sm:border-[#E6E8EE] flex flex-col overflow-hidden ${className}`}
      >
        {children}
      </main>
    </div>
  );
}
