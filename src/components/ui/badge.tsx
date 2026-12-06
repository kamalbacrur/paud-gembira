import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot as SlotPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none transition-[color,box-shadow] overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "border-transparent bg-[#EEF0FE] text-[#4E61F6] [a&]:hover:bg-[#E1E5FD]",
        destructive:
          "border-transparent bg-[#FDECEC] text-[#EE443F] [a&]:hover:bg-[#FAD8D8]",
        success:
          "border-transparent bg-[#E7F6EE] text-[#1A7F4B] [a&]:hover:bg-[#D5EFE1]",
        warning:
          "border-transparent bg-[#FFF1DB] text-[#C87A0A] [a&]:hover:bg-[#FFE6BF]",
        muted:
          "border-transparent bg-[#F2F4F8] text-[#6B7085] [a&]:hover:bg-[#E6E8EE]",
        outline:
          "border-border bg-card text-[#131927] [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? SlotPrimitive.Root : "span";

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
