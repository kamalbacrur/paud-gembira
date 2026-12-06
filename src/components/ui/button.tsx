import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot as SlotPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] font-semibold transition-all cursor-pointer disabled:pointer-events-none disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:bg-[#3D50E0] active:bg-[#3344CC] disabled:bg-[#A6B0FA] disabled:text-white",
        primary:
          "bg-primary text-primary-foreground shadow-xs hover:bg-[#3D50E0] active:bg-[#3344CC] disabled:bg-[#A6B0FA] disabled:text-white",
        destructive:
          "bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/30 disabled:opacity-50",
        outline:
          "border-[1.5px] border-input bg-card text-[#131927] shadow-2xs hover:bg-accent/50 hover:border-primary/30 disabled:text-[#9EA2AE] disabled:border-[#E5E7EA]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-2xs hover:bg-[#E1E5FD] disabled:opacity-50",
        ghost:
          "text-primary hover:bg-accent/70 hover:text-[#3D50E0] disabled:text-[#9EA2AE]",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2 text-sm",
        pwa: "h-[48px] px-5 py-3.5 text-[16px] leading-[20px]",
        sm: "h-9 rounded-[10px] gap-1.5 px-3 text-[13px]",
        lg: "h-12 rounded-[12px] px-6 text-[16px]",
        icon: "size-9 rounded-[10px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  leftIcon?: React.ReactNode;
  fullWidth?: boolean;
}

function Button({
  className,
  variant = "default",
  size,
  asChild = false,
  leftIcon,
  fullWidth,
  children,
  ...props
}: ButtonProps) {
  // Jika size tidak diisi dan variant adalah primary/default (pola form PWA), gunakan tinggi nyaman 48px
  const resolvedSize =
    size ?? (variant === "primary" || variant === "default" ? "pwa" : "default");
  const resolvedFullWidth = fullWidth ?? (size === undefined && !asChild);

  if (asChild) {
    return (
      <SlotPrimitive.Root
        data-slot="button"
        className={cn(
          buttonVariants({ variant, size: resolvedSize }),
          resolvedFullWidth && "w-full",
          className
        )}
        {...props}
      >
        {children}
      </SlotPrimitive.Root>
    );
  }

  return (
    <button
      data-slot="button"
      className={cn(
        buttonVariants({ variant, size: resolvedSize }),
        resolvedFullWidth && "w-full",
        className
      )}
      {...props}
    >
      {leftIcon ? <span className="shrink-0 flex items-center">{leftIcon}</span> : null}
      {children}
    </button>
  );
}

export { Button, buttonVariants };
