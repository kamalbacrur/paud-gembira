import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost";
  leftIcon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  leftIcon,
  fullWidth = true,
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-[12px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4E61F6]/40 cursor-pointer disabled:cursor-not-allowed";

  const variants = {
    primary:
      "h-[48px] px-[20px] py-[14px] text-[16px] leading-[20px] bg-[#4E61F6] text-white hover:bg-[#3D50E0] active:bg-[#3344CC] disabled:bg-[#A6B0FA]",
    outline:
      "h-[40px] px-[16px] py-[12px] text-[14px] leading-[16px] bg-transparent border-[1.5px] border-[#E5E7EA] text-[#131927] hover:bg-white disabled:text-[#9EA2AE] disabled:border-[#E5E7EA]",
    ghost:
      "h-[40px] px-[16px] py-[12px] text-[14px] leading-[16px] bg-transparent text-[#4E61F6] hover:bg-[#EEF0FE]/60 disabled:text-[#9EA2AE]",
  };

  return (
    <button
      disabled={disabled}
      className={`${base} ${variants[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {leftIcon ? <span className="shrink-0 flex items-center">{leftIcon}</span> : null}
      <span>{children}</span>
    </button>
  );
}
