"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { forwardRef } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  leftIcon?: ReactNode;
  rightElement?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, leftIcon, rightElement, id, className = "", ...props },
  ref
) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-[8px] w-full">
      <label
        htmlFor={inputId}
        className="text-[16px] font-medium leading-[24px] text-[#131927]"
      >
        {label}
      </label>

      <div
        className={`flex items-center gap-[12px] rounded-[12px] border-[1.5px] bg-transparent p-[12px] transition-colors focus-within:bg-white ${
          error
            ? "border-[#EE443F] focus-within:border-[#EE443F]"
            : "border-[#E5E7EA] focus-within:border-[#4E61F6]"
        }`}
      >
        {leftIcon ? (
          <span className="shrink-0 size-[24px] flex items-center justify-center">
            {leftIcon}
          </span>
        ) : null}

        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={`flex-1 min-w-0 bg-transparent text-[16px] leading-[24px] text-[#131927] placeholder:text-[#9EA2AE] focus:outline-none ${className}`}
          {...props}
        />

        {rightElement ? (
          <span className="shrink-0 flex items-center justify-center">
            {rightElement}
          </span>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-[14px] leading-[20px] text-[#EE443F]">
          {error}
        </p>
      ) : null}
    </div>
  );
});
