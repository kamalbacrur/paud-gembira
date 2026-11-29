"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { forwardRef, useImperativeHandle, useRef } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  leftIcon?: ReactNode;
  rightElement?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, leftIcon, rightElement, id, className = "", type, ...props },
  forwardedRef
) {
  const innerRef = useRef<HTMLInputElement | null>(null);
  useImperativeHandle(forwardedRef, () => innerRef.current as HTMLInputElement);

  const inputId = id || label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const isPicker = type === "date" || type === "time";

  const openNativePicker = () => {
    const el = innerRef.current;
    if (!el || el.disabled || el.readOnly) return;
    el.focus();
    if (isPicker && typeof el.showPicker === "function") {
      try {
        el.showPicker();
      } catch {
        // Fallback ke fokus standar pada browser lama
      }
    }
  };

  return (
    <div className="flex flex-col gap-[8px] w-full">
      <label
        htmlFor={inputId}
        className="text-[15px] font-medium leading-[22px] text-[#131927]"
      >
        {label}
      </label>

      <div
        onClick={isPicker ? openNativePicker : undefined}
        className={`flex items-center gap-[10px] rounded-[12px] border-[1.5px] bg-white py-[11px] transition-colors ${
          isPicker ? "px-[10px] sm:px-[12px] cursor-pointer" : "px-[12px]"
        } ${
          error
            ? "border-[#EE443F] focus-within:border-[#EE443F]"
            : "border-[#E5E7EA] focus-within:border-[#4E61F6]"
        }`}
      >
        {leftIcon ? (
          <span className="shrink-0 size-[22px] flex items-center justify-center">
            {leftIcon}
          </span>
        ) : null}

        <input
          ref={innerRef}
          id={inputId}
          type={type}
          aria-invalid={Boolean(error)}
          className={`flex-1 min-w-0 bg-transparent leading-[22px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none ${
            isPicker
              ? "text-[14px] sm:text-[15px] cursor-pointer"
              : "text-[15px]"
          } ${className}`}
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
        <p role="alert" className="text-[13px] leading-[18px] text-[#EE443F]">
          {error}
        </p>
      ) : null}
    </div>
  );
});
