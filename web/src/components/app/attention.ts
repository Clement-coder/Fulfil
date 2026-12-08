"use client";

import { useMemo } from "react";
import { isAddressEqual, type Address } from "viem";
import { useAccount } from "wagmi";
import { formatNgn, formatTimeLeft } from "@/lib/format";
import { useIntents, useNow } from "@/lib/fulfil/react";
import type { Intent } from "@/lib/fulfil/types";
import type { IconName } from "../icons";

/** Payments that need the connected wallet to do something (dashboard card, sidebar badge). */
export interface AttentionItem {
  intent: Intent;
  title: string;
  detail: string;
  href: string;
  tone: "lime" | "yellow" | "orange";
  icon: IconName;
}

export function needsAttention(intents: Intent[], me: Address | undefined, now: number): AttentionItem[] {
  if (!me) return [];
  const items: AttentionItem[] = [];
  for (const i of intents) {
    const isPayer = isAddressEqual(i.payer, me);
    const isOperator = !!i.operator && isAddressEqual(i.operator, me);
    const amount = formatNgn(i.localAmount);
    const href = `/app/intents/${i.id}`;
    if (i.state === "ProofSubmitted" && i.challengeEndsAt !== null && now >= i.challengeEndsAt) {
      items.push({ intent: i, title: "Ready to complete", detail: `${amount} · review period is over`, href, tone: "lime", icon: "unlock" });
    } else if (i.state === "ProofSubmitted" && isPayer) {
      items.push({ intent: i, title: "Confirm it arrived", detail: `${amount} · proof of payment received`, href, tone: "lime", icon: "check" });
    } else if (i.state === "Matched" && now > i.deadline) {
      items.push({ intent: i, title: "Refund available", detail: `${amount} · the deadline passed`, href, tone: "orange", icon: "refresh" });
    } else if (i.state === "Matched" && isOperator) {
      items.push({ intent: i, title: "Finish this payout", detail: `${amount} · ${formatTimeLeft(i.deadline - now)} left`, href: "/app/operator", tone: "yellow", icon: "bank" });
    } else if (i.state === "Open" && isPayer && now > i.deadline) {
      items.push({ intent: i, title: "No operator took it", detail: `${amount} · cancel to unlock your money`, href, tone: "orange", icon: "clock" });
    }
  }
  return items;
}

/** How many of the wallet's payments need it to act. */
export function useAttentionCount(): number {
  const { address } = useAccount();
  const asPayer = useIntents({ payer: address }, { enabled: !!address });
  const asOperator = useIntents({ operator: address }, { enabled: !!address });
  const now = useNow(15_000);
  return useMemo(() => {
    const merged = [...(asPayer.data ?? []), ...(asOperator.data ?? [])];
    const unique = [...new Map(merged.map((i) => [i.id, i])).values()];
    return needsAttention(unique, address, now).length;
  }, [asPayer.data, asOperator.data, address, now]);
}
