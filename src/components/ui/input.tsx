"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

export interface InputProps extends React.ComponentProps<"input"> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, leftIcon, rightElement, id, className, type, ...props },
  forwardedRef
) {
  const innerRef = React.useRef<HTMLInputElement | null>(null);
  React.useImperativeHandle(forwardedRef, () => innerRef.current as HTMLInputElement);

  const generatedId = React.useId();
  const inputId =
    id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, "-") : generatedId);
  const isPicker = type === "date" || type === "time";

  const openNativePicker = () => {
    const el = innerRef.current;
    if (!el || el.disabled || el.readOnly) return;
    el.focus();
    if (isPicker && typeof el.showPicker === "function") {
      try {
        el.showPicker();
      } catch {
        // Fallback fokus standar
      }
    }
  };

  // Mode primitif murni shadcn/ui (<Input /> tanpa dekorator field)
  if (!label && !error && !leftIcon && !rightElement) {
    return (
      <input
        ref={innerRef}
        id={id}
        type={type}
        data-slot="input"
        onClick={isPicker ? openNativePicker : props.onClick}
        className={cn(
          "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground flex h-10 w-full min-w-0 rounded-[12px] border-[1.5px] border-input bg-card px-3 py-2 text-[14px] text-[#131927] shadow-2xs transition-[color,box-shadow,border-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
          "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20",
          "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
          isPicker && "cursor-pointer",
          className
        )}
        {...props}
      />
    );
  }

  return (
    <div data-slot="input-field" className="flex flex-col gap-2 w-full">
      {label ? (
        <Label
          htmlFor={inputId}
          className="text-[15px] font-medium leading-[22px] text-[#131927]"
        >
          {label}
        </Label>
      ) : null}

      <div
        onClick={isPicker ? openNativePicker : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-[12px] border-[1.5px] bg-card py-[11px] shadow-2xs transition-[border-color,box-shadow]",
          isPicker ? "px-2.5 sm:px-3 cursor-pointer" : "px-3",
          error
            ? "border-destructive focus-within:border-destructive focus-within:ring-[3px] focus-within:ring-destructive/20"
            : "border-input focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20"
        )}
      >
        {leftIcon ? (
          <span className="shrink-0 size-[22px] flex items-center justify-center text-muted-foreground">
            {leftIcon}
          </span>
        ) : null}

        <input
          ref={innerRef}
          id={inputId}
          type={type}
          data-slot="input"
          aria-invalid={Boolean(error)}
          className={cn(
            "flex-1 min-w-0 bg-transparent leading-[22px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
            isPicker ? "text-[14px] sm:text-[15px] cursor-pointer" : "text-[15px]",
            className
          )}
          {...props}
        />

        {rightElement ? (
          <span
            onClick={isPicker ? openNativePicker : undefined}
            className="shrink-0 flex items-center justify-center"
          >
            {rightElement}
          </span>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-[13px] leading-[18px] text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
});

export { Input };
