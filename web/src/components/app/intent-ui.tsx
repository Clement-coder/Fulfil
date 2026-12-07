"use client";

import Link from "next/link";
import { isAddressEqual, type Address, type Hex } from "viem";
import { formatDateTime, formatNgn, formatTimeLeft, formatTusd8, shortHex } from "@/lib/format";
import { useBeneficiary, useNow } from "@/lib/fulfil/react";
import { TERMINAL_STATES, type Intent } from "@/lib/fulfil/types";
import { Icon } from "../icons";
import { StatusBadge } from "../ui/badges";
import { Skeleton } from "../ui/primitives";
import { cx } from "../ui/cx";

export type Direction = "Sent" | "Sent by AI" | "Delivering";

export function directionOf(intent: Intent, me: Address | undefined): Direction {
  if (me && intent.operator && isAddressEqual(intent.operator, me) && !isAddressEqual(intent.payer, me)) return "Delivering";
  return intent.agent ? "Sent by AI" : "Sent";
}

/** The deadline that matters right now: challenge end once proof is in, else the payout deadline. */
export function activeDeadline(intent: Intent): number | null {
  if (TERMINAL_STATES.includes(intent.state)) return null;
  if (intent.state === "ProofSubmitted") return intent.challengeEndsAt;
  return intent.deadline;
}

export function TimeLeft({ intent, className }: { intent: Intent; className?: string }) {
  const now = useNow();
  const target = activeDeadline(intent);
  if (target === null) return <span className={cx("text-white/35", className)}>—</span>;
  const left = target - now;
  const label = intent.state === "ProofSubmitted" ? (left > 0 ? `Review ends in ${formatTimeLeft(left)}` : "Ready to complete") : formatTimeLeft(left);
  const urgent = left > 0 && left < 5 * 60_000;
  return (
    <span className={cx("inline-flex items-center gap-1.5 font-mono text-[12px]", left <= 0 ? "text-[#ff9a6b]" : urgent ? "text-yellow" : "text-white/70", className)}>
      <Icon name="clock" className="size-3.5" />
      {label}
    </span>
  );
}

/** Masked beneficiary from the simulated bank layer ("GTBank •••• 6789"). */
export function BeneficiaryLabel({ hash, withName = false }: { hash: Hex; withName?: boolean }) {
  const { data, isLoading } = useBeneficiary(hash);
  if (isLoading) return <Skeleton className="h-4 w-28" />;
  if (!data) return <span className="font-mono text-[12px] text-white/45">{shortHex(hash)}</span>;
  return (
    <span className="min-w-0">
      {withName && <span className="block truncate text-[13.5px] text-white">{data.accountName}</span>}
      <span className={cx("block truncate", withName ? "text-[12px] text-white/50" : "text-[13px] text-white/80")}>
        {data.bankName} <span className="font-mono">•••• {data.last4}</span>
      </span>
    </span>
  );
}

/** Responsive list of intents: a table on wide screens, cards on narrow ones. */
export function IntentTable({ intents, me }: { intents: Intent[]; me: Address | undefined }) {
  return (
    <>
      <table className="hidden w-full text-left md:table">
        <thead>
          <tr className="border-b border-white/[.06] font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">
            <th className="py-3 pl-6 pr-3 font-normal">Payment</th>
            <th className="px-3 py-3 font-normal">Type</th>
            <th className="px-3 py-3 font-normal">Amount</th>
            <th className="px-3 py-3 font-normal">Recipient</th>
            <th className="px-3 py-3 font-normal">Status</th>
            <th className="px-3 py-3 font-normal">Time left</th>
            <th className="py-3 pl-3 pr-6 font-normal">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[.05]">
          {intents.map((i) => (
            <tr key={i.id} className="group relative transition-colors duration-300 hover:bg-white/[.03]">
              <td className="py-3.5 pl-6 pr-3">
                <span aria-hidden="true" className="absolute bottom-2.5 left-0 top-2.5 w-[3px] origin-center scale-y-0 rounded-r-full bg-lime transition-transform duration-300 ease-[var(--ease-soft)] group-hover:scale-y-100" />
                <Link href={`/app/intents/${i.id}`} className="block font-mono text-[12.5px] text-white after:absolute after:inset-0 after:content-['']">
                  {shortHex(i.id)}
                </Link>
                <span className="block text-[11.5px] text-white/35">{formatDateTime(i.createdAt)}</span>
              </td>
              <td className="px-3 py-3.5 text-[13px] text-white/70">
                <DirectionTag direction={directionOf(i, me)} />
              </td>
              <td className="px-3 py-3.5">
                <span className="block text-[13px] text-white">{formatTusd8(i.amount, { maxDecimals: 2 })} tUSD8</span>
                <span className="block text-[11.5px] text-white/40">{formatNgn(i.localAmount)}</span>
              </td>
              <td className="max-w-[200px] px-3 py-3.5">
                <BeneficiaryLabel hash={i.beneficiaryHash} />
              </td>
              <td className="px-3 py-3.5">
                <StatusBadge state={i.state} />
              </td>
              <td className="px-3 py-3.5">
                <TimeLeft intent={i} />
              </td>
              <td className="py-3.5 pl-3 pr-6 text-right">
                <Icon name="chevronRight" className="ml-auto size-4 text-white/25 transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-lime" strokeWidth={2} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-white/[.05] md:hidden">
        {intents.map((i) => (
          <li key={i.id}>
            <Link href={`/app/intents/${i.id}`} className="flex flex-col gap-2.5 px-5 py-4 transition-colors active:bg-white/[.03]">
              <span className="flex items-center justify-between gap-3">
                <span className="font-mono text-[12.5px] text-white">{shortHex(i.id)}</span>
                <StatusBadge state={i.state} />
              </span>
              <span className="flex items-end justify-between gap-3">
                <span>
                  <span className="block text-[14px] text-white">{formatTusd8(i.amount, { maxDecimals: 2 })} tUSD8</span>
                  <span className="block text-[12px] text-white/40">
                    {formatNgn(i.localAmount)} · <DirectionTag direction={directionOf(i, me)} plain />
                  </span>
                </span>
                <TimeLeft intent={i} />
              </span>
              <BeneficiaryLabel hash={i.beneficiaryHash} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function DirectionTag({ direction, plain }: { direction: Direction; plain?: boolean }) {
  const icon = direction === "Delivering" ? "userCheck" : direction === "Sent by AI" ? "chipSpark" : "send";
  if (plain) return <>{direction}</>;
  return (
    <span className="inline-flex items-center gap-2">
      <Icon name={icon} className="size-4 text-white/40" />
      {direction}
    </span>
  );
}
