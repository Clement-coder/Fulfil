"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { isAddressEqual, type Address } from "viem";
import { useAccount } from "wagmi";
import { LOW_GAS_THRESHOLD } from "@/lib/chain";
import { formatGas, formatNgn, formatTimeLeft, formatUsdc, shortHex } from "@/lib/format";
import { useIntents, useNow, useWalletBalances } from "@/lib/fulfil/react";
import type { Intent } from "@/lib/fulfil/types";
import { useRole } from "@/lib/local-store";
import { Icon, type IconName } from "../../icons";
import { SimulatedBadge } from "../../ui/badges";
import { EmptyState } from "../../ui/EmptyState";
import { Banner, Button, ButtonLink, Card, PageHeader, Segmented, Skeleton, Spotlight, trackSpotlight } from "../../ui/primitives";
import { cx } from "../../ui/cx";
import { IntentTable } from "../intent-ui";

type Tab = "all" | "sent" | "delivering";
import { AttentionRowsSkeleton, PaymentRowsSkeleton } from "../skeletons";


export default function Dashboard() {
  const { address } = useAccount();
  const [role] = useRole(address);
  const balances = useWalletBalances();
  const asPayer = useIntents({ payer: address }, { enabled: !!address });
  const asOperator = useIntents({ operator: address }, { enabled: !!address });
  const now = useNow(5_000);
  const [tab, setTab] = useState<Tab>("all");

  const all = useMemo(() => {
    const merged = [...(asPayer.data ?? []), ...(asOperator.data ?? [])];
    return [...new Map(merged.map((i) => [i.id, i])).values()].sort((x, y) => y.createdAt - x.createdAt);
  }, [asPayer.data, asOperator.data]);

  const sent = all.filter((i) => address && isAddressEqual(i.payer, address));
  const delivering = all.filter((i) => address && i.operator && isAddressEqual(i.operator, address));
  const shown = (tab === "sent" ? sent : tab === "delivering" ? delivering : all).slice(0, 10);
  const loading = asPayer.isLoading || asOperator.isLoading;
  const attention = needsAttention(all, address, now);

  const actions: QuickActionProps[] = [
    { href: "/app/pay", icon: "send", tone: "lime", title: "Send a payment", body: "Pay someone’s bank account in naira." },
    { href: "/app/pay/invoice", icon: "chipSpark", tone: "yellow", title: "Pay an invoice", body: "Paste an invoice and AI fills in the details." },
    { href: "/app/operator", icon: "userCheck", tone: "white", title: "Deliver payouts", body: "Work as an operator and earn a fee each time." },
  ];
  if (role === "operator") actions.unshift(actions.pop()!);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Overview"
        title="Home"
        lede="Your balance, anything that needs you, and all your payments in one place. You can send to a person, to a bank account, or pay an invoice."
        actions={
          <>
            <ButtonLink href="/app/pay/person" variant="secondary" icon="userCheck">
              Send to a person
            </ButtonLink>
            <ButtonLink href="/app/pay/invoice" variant="secondary" icon="chipSpark">
              Pay an invoice
            </ButtonLink>
            <ButtonLink href={role === "operator" ? "/app/operator" : "/app/pay"} icon="arrowRight">
              {role === "operator" ? "Go to operator page" : "Send to bank"}
            </ButtonLink>
          </>
        }
      />

      {balances.isError && (
        <Banner
          tone="danger"
          title="We couldn’t load your balance"
          action={
            <Button size="sm" variant="secondary" icon="refresh" onClick={balances.refetch}>
              Try again
            </Button>
          }
        >
          The network didn’t respond. Your payments still show below.
        </Banner>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <BalanceCard balances={balances} />
        <AttentionCard items={attention} loading={loading} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {actions.map((action, i) => (
          <QuickAction key={action.href} {...action} delay={i * 60} />
        ))}
      </div>

      <Card className="animate-rise overflow-hidden [animation-delay:120ms]">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-[17px] font-normal tracking-[-0.02em]">Your payments</h2>
            <SimulatedBadge />
          </div>
          <Segmented
            role="tablist"
            size="sm"
            label="Show payments"
            value={tab}
            onChange={setTab}
            options={[
              { value: "all", label: <TabLabel text="All" count={all.length} on={tab === "all"} /> },
              { value: "sent", label: <TabLabel text="Sent" count={sent.length} on={tab === "sent"} /> },
              { value: "delivering", label: <TabLabel text="Delivering" count={delivering.length} on={tab === "delivering"} /> },
            ]}
          />
        </div>
        <div className="border-t border-white/[.06]">
          {loading ? (
            <PaymentRowsSkeleton rows={4} />
          ) : shown.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon="receiptCheck"
                title={tab === "delivering" ? "Nothing to deliver yet" : "No payments yet"}
                action={
                  tab === "delivering" ? (
                    <ButtonLink href="/app/operator" variant="secondary" icon="userCheck">
                      Go to the operator page
                    </ButtonLink>
                  ) : (
                    <ButtonLink href="/app/pay" icon="arrowRight">
                      Send your first payment
                    </ButtonLink>
                  )
                }
              >
                {tab === "delivering"
                  ? "Payouts you take on as an operator will show up here."
                  : "Payments you send or deliver will show up here, with their status and time left."}
              </EmptyState>
            </div>
          ) : (
            <IntentTable intents={shown} me={address} />
          )}
        </div>
      </Card>
    </div>
  );
}

function TabLabel({ text, count, on }: { text: string; count: number; on: boolean }) {
  return (
    <span className="flex items-center gap-2">
      {text}
      <span className={cx("font-mono text-[10.5px] transition-colors", on ? "text-lime" : "text-white/35")}>{count}</span>
    </span>
  );
}

/* ================================================================
   Balance
   ================================================================ */

function BalanceCard({ balances }: { balances: ReturnType<typeof useWalletBalances> }) {
  const lowGas = balances.gas !== undefined && balances.gas < LOW_GAS_THRESHOLD;
  const metrics: { label: string; value: string; hint: string; icon: IconName; warn?: boolean }[] = [
    { label: "Locked in payments", value: `${formatUsdc(balances.locked, { maxDecimals: 2 })} USDC`, hint: "Held until delivered", icon: "lock" },
    { label: "Operator deposit", value: `${formatUsdc(balances.bond, { maxDecimals: 2 })} USDC`, hint: "Your safety deposit", icon: "coinsShield" },
    {
      label: "Network fee balance",
      value: balances.gas === undefined ? "—" : `${formatGas(balances.gas)} tQDAY`,
      hint: lowGas ? "Running low. Top up soon" : "Pays the network fees",
      icon: lowGas ? "alert" : "bolt",
      warn: lowGas,
    },
  ];

  return (
    <Card interactive className="animate-rise p-6 xl:col-span-2">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-[radial-gradient(closest-side,rgba(207,255,138,.10),transparent)]" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] text-white/55">Wallet balance</p>
          {balances.isLoading ? (
            <Skeleton className="mt-3 h-11 w-56" />
          ) : (
            <p className="mt-2 flex items-baseline gap-2.5">
              <span className="font-display text-[clamp(32px,3.6vw,44px)] leading-none tracking-[-0.04em] text-white">
                {balances.usdc === undefined ? "—" : formatUsdc(balances.usdc, { maxDecimals: 2 })}
              </span>
              <span className="text-[14px] text-white/45">USDC</span>
            </p>
          )}
          <p className="mt-3 inline-flex items-center gap-2 text-[13px] text-white/55">
            <span className="relative size-1.5 rounded-full bg-lime" aria-hidden="true">
              <span className="absolute inset-0 animate-ping-soft rounded-full bg-lime" />
            </span>
            {balances.spendable === undefined ? "Loading your balance…" : `${formatUsdc(balances.spendable, { maxDecimals: 2 })} USDC ready to send`}
          </p>
        </div>
        <button
          type="button"
          onClick={balances.refetch}
          className="group/r inline-flex h-9 items-center gap-2 rounded-[11px] px-3 text-[12.5px] text-white/60 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] transition-[background,color,box-shadow] duration-300 hover:bg-white/[.06] hover:text-white hover:shadow-[inset_0_0_0_1px_rgba(207,255,138,.3)]"
        >
          <Icon name="refresh" className="size-3.5 transition-transform duration-700 ease-[var(--ease-soft)] group-hover/r:rotate-180" />
          Refresh
        </button>
      </div>

      <dl className="relative mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-[18px] bg-white/[.06] sm:grid-cols-3">
        {metrics.map((m) => (
          <div key={m.label} className="group/m flex items-center gap-3 bg-[#0a0b0a] p-4 transition-colors duration-300 hover:bg-[#0e100d]">
            <span
              className={cx(
                "grid size-9 shrink-0 place-items-center rounded-[11px] transition-[background,color,transform] duration-500 ease-[var(--ease-spring)] group-hover/m:-rotate-6 group-hover/m:scale-105",
                m.warn ? "bg-yellow/12 text-yellow" : "bg-white/[.05] text-white/60 group-hover/m:bg-lime/15 group-hover/m:text-lime",
              )}
            >
              <Icon name={m.icon} className="size-[17px]" />
            </span>
            <div className="min-w-0">
              <dt className="text-[12px] text-white/45">{m.label}</dt>
              <dd className="truncate text-[15px] text-white">{m.value}</dd>
              <dd className={cx("text-[11.5px]", m.warn ? "text-yellow" : "text-white/35")}>{m.hint}</dd>
            </div>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/* ================================================================
   Needs attention
   ================================================================ */

interface AttentionItem {
  intent: Intent;
  title: string;
  detail: string;
  href: string;
  tone: "lime" | "yellow" | "orange";
  icon: IconName;
}

function needsAttention(intents: Intent[], me: Address | undefined, now: number): AttentionItem[] {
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

function AttentionCard({ items, loading }: { items: AttentionItem[]; loading: boolean }) {
  const tones = {
    lime: "bg-lime/12 text-lime group-hover:bg-lime group-hover:text-[#0b0b0b]",
    yellow: "bg-yellow/12 text-yellow group-hover:bg-yellow group-hover:text-[#0b0b0b]",
    orange: "bg-orange/14 text-[#ff9a6b] group-hover:bg-[#ff9a6b] group-hover:text-[#0b0b0b]",
  } as const;
  return (
    <Card className="flex animate-rise flex-col p-6 [animation-delay:60ms]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[17px] font-normal tracking-[-0.02em]">Needs your attention</h2>
        {items.length > 0 && (
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-lime px-2 font-mono text-[11px] font-semibold text-[#0b0b0b]">{items.length}</span>
        )}
      </div>
      {loading ? (
        <AttentionRowsSkeleton rows={2} />
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-lime/10 text-lime shadow-[0_0_0_6px_rgba(207,255,138,.04)]">
            <Icon name="check" className="size-5" strokeWidth={2.2} />
          </span>
          <p className="text-[14px] text-white">You’re all caught up</p>
          <p className="max-w-[250px] text-[12.5px] leading-relaxed text-white/45">
            When a payment needs you to confirm, finish or refund it, it will show up here.
          </p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-1">
          {items.slice(0, 4).map((item) => (
            <li key={item.intent.id}>
              <Link href={item.href} className="group flex items-center gap-3 rounded-[14px] p-2.5 transition-colors duration-300 hover:bg-white/[.045]">
                <span
                  className={cx(
                    "grid size-9 shrink-0 place-items-center rounded-[11px] transition-[background,color,transform] duration-500 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-105",
                    tones[item.tone],
                  )}
                >
                  <Icon name={item.icon} className="size-[17px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] text-white">{item.title}</span>
                  <span className="block truncate text-[12px] text-white/45">
                    {item.detail} · <span className="font-mono">{shortHex(item.intent.id)}</span>
                  </span>
                </span>
                <Icon name="arrowRight" className="size-4 -translate-x-1 text-lime opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
              </Link>
            </li>
          ))}
          {items.length > 4 && <li className="px-2.5 pt-1 text-[12px] text-white/40">+{items.length - 4} more in Your payments</li>}
        </ul>
      )}
    </Card>
  );
}

/* ================================================================
   Quick actions
   ================================================================ */

interface QuickActionProps {
  href: string;
  icon: IconName;
  tone: "lime" | "yellow" | "white";
  title: string;
  body: string;
  delay?: number;
}

function QuickAction({ href, icon, tone, title, body, delay = 0 }: QuickActionProps) {
  const tile = {
    lime: "bg-lime text-[#0b0b0b]",
    yellow: "bg-yellow text-[#0b0b0b]",
    white: "bg-white/[.08] text-white group-hover:bg-white group-hover:text-[#0b0b0b]",
  }[tone];
  return (
    <Link
      href={href}
      onPointerMove={trackSpotlight}
      style={{ animationDelay: `${90 + delay}ms` }}
      className="group relative flex animate-rise items-center gap-4 overflow-hidden rounded-[20px] bg-white/[.025] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)] transition-[background,box-shadow,translate] duration-500 ease-[var(--ease-soft)] hover:-translate-y-0.5 hover:bg-white/[.04] hover:shadow-[inset_0_0_0_1px_rgba(207,255,138,.3),0_20px_40px_-24px_rgba(0,0,0,.8)]"
    >
      <Spotlight />
      <span className={cx("relative grid size-11 shrink-0 place-items-center rounded-[14px] transition-[background,color,transform] duration-500 ease-[var(--ease-spring)] group-hover:-rotate-[8deg] group-hover:scale-105", tile)}>
        <Icon name={icon} className="size-5" />
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block text-[14px] font-medium text-white">{title}</span>
        <span className="block text-[12.5px] leading-snug text-white/45">{body}</span>
      </span>
      <Icon name="arrowRight" className="relative size-4 shrink-0 text-white/30 transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-lime" />
    </Link>
  );
}
