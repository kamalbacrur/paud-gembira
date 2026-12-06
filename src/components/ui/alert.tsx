import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative w-full rounded-[12px] border-[1.5px] p-4 text-sm grid has-[>svg]:grid-cols-[calc(var(--spacing)*5)_1fr] grid-cols-[0_1fr] has-[>svg]:gap-x-3 gap-y-1 items-start [&>svg]:size-5 [&>svg]:translate-y-0.5 [&>svg]:text-current",
  {
    variants: {
      variant: {
        default: "bg-card text-card-foreground border-border",
        destructive:
          "border-[#EE443F] bg-[#FDECEC] text-[#131927] [&>svg]:text-[#EE443F] *:data-[slot=alert-description]:text-[#6D717F]",
        warning:
          "border-[#F5D49B] bg-[#FFF8EB] text-[#9A5B00] [&>svg]:text-[#C87A0A] *:data-[slot=alert-description]:text-[#7A4A05]",
        success:
          "border-[#BDE5CD] bg-[#E7F6EE] text-[#1A7F4B] [&>svg]:text-[#1A7F4B] *:data-[slot=alert-description]:text-[#246643]",
        info: "border-[#DCE2FE] bg-[#EEF0FE] text-[#1E2235] [&>svg]:text-[#4E61F6] *:data-[slot=alert-description]:text-[#3B425C]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface AlertProps
  extends Omit<React.ComponentProps<"div">, "title">,
    VariantProps<typeof alertVariants> {
  title?: React.ReactNode;
  description?: React.ReactNode;
}

function Alert({
  className,
  variant,
  title,
  description,
  children,
  ...props
}: AlertProps) {
  // Mode ringkas <Alert title="..." description="..." /> tetap didukung
  if ((title || description) && !children) {
    const resolvedVariant = variant ?? "destructive";
    return (
      <div
        data-slot="alert"
        role="alert"
        className={cn(alertVariants({ variant: resolvedVariant }), className)}
        {...props}
      >
        <AlertCircle className="size-5 shrink-0" />
        {title ? <AlertTitle>{title}</AlertTitle> : null}
        {description ? <AlertDescription>{description}</AlertDescription> : null}
      </div>
    );
  }

  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "col-start-2 line-clamp-2 min-h-4 font-semibold tracking-tight text-[15px] leading-[22px]",
        className
      )}
      {...props}
    />
  );
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-muted-foreground col-start-2 block space-y-1 text-[13.5px] leading-[20px] [&_p]:leading-relaxed",
        className
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, alertVariants };
