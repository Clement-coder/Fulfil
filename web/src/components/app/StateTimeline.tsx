"use client";

import type { ReactNode } from "react";
import { formatDateTime, formatTimeLeft, shortHex } from "@/lib/format";
import type { Intent } from "@/lib/fulfil/types";
import type { PayoutRecord } from "@/lib/rail/simulated-bank";
import { Icon, type IconName } from "../icons";
import { SimulatedBadge } from "../ui/badges";
import { cx } from "../ui/cx";
import a from "./app.module.css";

type StepState = "done" | "current" | "upcoming" | "failed";

interface Step {
  key: string;
  icon: IconName;
  title: string;
  state: StepState;
  at?: number | null;
  detail?: ReactNode;
  badge?: ReactNode;
}

/** Created → Matched → Payout sent (simulated) → Receipt verified → Challenge window → Released / Refunded. */
export function buildSteps(intent: Intent, payout: PayoutRecord | null, now: number): Step[] {
  const s = intent.state;
  const cancelled = s === "Cancelled";
  const refunded = s === "Refunded";
  const matched = intent.matchedAt !== null;
  const proven = intent.proofSubmittedAt !== null;
  const released = s === "Released";

  const steps: Step[] = [
    {
      key: "created",
      icon: "lock",
      title: "Payment created",
      state: "done",
      at: intent.createdAt,
      detail: intent.agent ? `Set up by your AI assistant (${shortHex(intent.agent)})` : "Your tUSD8 is locked safely",
    },
    {
      key: "matched",
      icon: "userCheck",
      title: cancelled ? "Cancelled" : "An operator took the job",
      state: cancelled ? "failed" : matched ? "done" : "current",
      at: cancelled ? intent.closedAt : intent.matchedAt,
      detail: cancelled ? "Cancelled before an operator took it. The money was unlocked." : intent.operator ? `Operator ${shortHex(intent.operator)} put down a deposit` : "Waiting for an operator to take it",
    },
  ];
  if (cancelled) return steps;

  steps.push(
    {
      key: "payout",
      icon: "bank",
      title: "Money sent to the recipient",
      badge: <SimulatedBadge label="Simulated" />,
      state: payout ? "done" : refunded ? "failed" : matched ? "current" : "upcoming",
      at: payout?.paidAt,
      detail: payout ? `Bank reference ${payout.payoutRef}` : refunded ? "The operator didn’t pay out in time" : "The operator pays the recipient in naira",
    },
    {
      key: "receipt",
      icon: "receiptCheck",
      title: "Proof of payment checked",
      state: proven ? "done" : refunded ? "failed" : payout ? "current" : "upcoming",
      at: intent.proofSubmittedAt,
      detail: proven ? "A trusted checker confirmed the payout" : "A trusted checker confirms the payout happened",
    },
    {
      key: "challenge",
      icon: "clock",
      title: "Review period",
      state: released ? "done" : refunded ? "failed" : proven ? "current" : "upcoming",
      at: released ? intent.closedAt : null,
      detail:
        proven && intent.challengeEndsAt && !released
          ? intent.challengeEndsAt > now
            ? `Ends in ${formatTimeLeft(intent.challengeEndsAt - now)}`
            : "Over. The money can now be released."
          : "A short wait in case something looks wrong",
    },
    {
      key: "final",
      icon: refunded ? "refresh" : "unlock",
      title: refunded ? "Refunded" : "Completed",
      state: released || refunded ? "done" : "upcoming",
      at: intent.closedAt,
      detail: refunded ? "No proof by the deadline, so the money went back and the operator lost part of their deposit" : "The operator was paid for delivering the money",
    },
  );
  return steps;
}

export function StateTimeline({ intent, payout, now }: { intent: Intent; payout: PayoutRecord | null; now: number }) {
  const steps = buildSteps(intent, payout, now);
  const lastDone = steps.reduce((acc, st, i) => (st.state === "done" || st.state === "failed" ? i : acc), 0);
  const fill = steps.length > 1 ? lastDone / (steps.length - 1) : 1;

  return (
    <ol className={cx(a.rail, "grid gap-1")} style={{ "--fill": fill } as React.CSSProperties} aria-label="Payment timeline">
      {steps.map((st) => (
        <li key={st.key} className="relative grid grid-cols-[44px_minmax(0,1fr)] gap-4 py-2.5">
          <span
            className={cx(
              "relative z-10 grid size-11 place-items-center rounded-[15px] transition-[background,color,box-shadow] duration-500",
              st.state === "done" && "bg-lime text-[#0b0b0b]",
              st.state === "current" && "bg-[#141613] text-lime shadow-[inset_0_0_0_1.5px_rgba(207,255,138,.6),0_0_0_6px_rgba(207,255,138,.08)]",
              st.state === "upcoming" && "bg-[#141613] text-white/35 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]",
              st.state === "failed" && "bg-orange/15 text-[#ff9a6b] shadow-[inset_0_0_0_1px_rgba(255,90,31,.35)]",
            )}
            aria-hidden="true"
          >
            <Icon name={st.state === "done" && st.key !== "final" ? "check" : st.icon} className="size-5" strokeWidth={st.state === "done" ? 2.2 : 1.6} />
          </span>
          <div className={cx("min-w-0 pt-1", st.state === "upcoming" && "opacity-50")}>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-[15.5px] tracking-[-0.02em] text-white">{st.title}</p>
              {st.badge}
              {st.state === "current" && (
                <span className="rounded-full bg-lime/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-lime">Now</span>
              )}
              <span className="sr-only">({st.state})</span>
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">{st.detail}</p>
            {st.at ? <p className="mt-1 font-mono text-[11px] text-white/35">{formatDateTime(st.at)}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
