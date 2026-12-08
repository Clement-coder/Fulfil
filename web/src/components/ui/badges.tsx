import type { IntentState } from "@/lib/fulfil/types";
import { Icon } from "../icons";
import { cx } from "./cx";

const pill = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em]";

const STATE_STYLE: Record<IntentState, { label: string; cls: string; dot: string }> = {
  Open: { label: "Finding operator", cls: "bg-white/[.07] text-white/80", dot: "bg-white/70" },
  Matched: { label: "Paying out", cls: "bg-yellow/12 text-yellow", dot: "bg-yellow" },
  ProofSubmitted: { label: "Proof received", cls: "bg-[#8fd3ff]/12 text-[#9fdcff]", dot: "bg-[#9fdcff]" },
  Released: { label: "Completed", cls: "bg-lime text-[#0b0b0b]", dot: "bg-[#0b0b0b]" },
  Cancelled: { label: "Cancelled", cls: "bg-white/[.05] text-white/45", dot: "bg-white/35" },
  Refunded: { label: "Refunded", cls: "bg-orange/14 text-[#ff9a6b]", dot: "bg-[#ff9a6b]" },
};

/** A payment's status in plain words ("Paying out", "Completed"…). */
export const stateLabel = (state: IntentState) => STATE_STYLE[state].label;

export function StatusBadge({ state, className }: { state: IntentState; className?: string }) {
  const st = STATE_STYLE[state];
  return (
    <span className={cx(pill, st.cls, className)}>
      <span className={cx("size-1.5 rounded-full", st.dot)} aria-hidden="true" />
      {st.label}
    </span>
  );
}

/** Shown on everything that displays bank data or payout status: no real bank is involved. */
export function SimulatedBadge({ className, label = "Simulated bank" }: { className?: string; label?: string }) {
  return (
    <span className={cx(pill, "bg-yellow/10 text-yellow shadow-[inset_0_0_0_1px_rgba(248,211,91,.3)]", className)} title="No real bank is involved. Payouts are simulated for testing.">
      <Icon name="bank" className="size-3" strokeWidth={2} />
      {label}
    </span>
  );
}

/** Marks a transaction hash produced by the mock client. */
export function MockBadge({ className }: { className?: string }) {
  return (
    <span className={cx(pill, "px-2 py-0.5 bg-white/[.07] text-white/55", className)} title="Test transaction: nothing was sent to the blockchain yet">
      test
    </span>
  );
}

export function Pill({ children, className, tone = "default" }: { children: React.ReactNode; className?: string; tone?: "default" | "lime" | "warn" | "danger" }) {
  const tones = {
    default: "bg-white/[.06] text-white/70",
    lime: "bg-lime/12 text-lime shadow-[inset_0_0_0_1px_rgba(207,255,138,.25)]",
    warn: "bg-yellow/10 text-yellow shadow-[inset_0_0_0_1px_rgba(248,211,91,.3)]",
    danger: "bg-red/12 text-[#ff8a70] shadow-[inset_0_0_0_1px_rgba(255,59,31,.3)]",
  } as const;
  return <span className={cx(pill, tones[tone], className)}>{children}</span>;
}
