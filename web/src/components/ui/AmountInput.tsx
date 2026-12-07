"use client";

import { forwardRef, type InputHTMLAttributes } from "react";
import { cx } from "./cx";

/** Decimal amount input with a currency suffix and an optional "Max" shortcut. */
export const AmountInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { currency: string; onMax?: () => void; maxLabel?: string }
>(function AmountInput({ currency, onMax, maxLabel = "Max", className, ...rest }, ref) {
  return (
    <div
      className={cx(
        "flex h-14 items-center gap-2 rounded-[17px] bg-white/[.04] pl-4 pr-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)] transition-[box-shadow,background] duration-200",
        "focus-within:bg-white/[.06] focus-within:shadow-[inset_0_0_0_1.5px_rgba(207,255,138,.7),0_0_0_4px_rgba(207,255,138,.08)]",
        "has-[input[aria-invalid=true]]:shadow-[inset_0_0_0_1.5px_rgba(255,59,31,.6)]",
        className,
      )}
    >
      <input
        ref={ref}
        inputMode="decimal"
        autoComplete="off"
        className="h-full min-w-0 flex-1 bg-transparent font-display text-[20px] tracking-[-0.02em] text-white outline-none placeholder:text-white/25"
        {...rest}
      />
      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/50">{currency}</span>
      {onMax && (
        <button
          type="button"
          onClick={onMax}
          className="h-8 rounded-[10px] bg-white/[.07] px-2.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-lime transition hover:bg-lime/15"
        >
          {maxLabel}
        </button>
      )}
    </div>
  );
});
