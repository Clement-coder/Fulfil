"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { isAddressEqual, type Hex } from "viem";
import { useAccount } from "wagmi";
import { formatDateTime, formatNgn, formatTusd8, shortHex } from "@/lib/format";
import {
  useBeneficiary,
  useFulfil,
  useFulfilAction,
  useIntent,
  useIntents,
  useNow,
  usePayout,
} from "@/lib/fulfil/react";
import { RAIL_LABEL, type Intent, type IntentAction, type SignedReceipt } from "@/lib/fulfil/types";
import { MOCK_ATTESTER_ADDRESS, receiptHash, recoverReceiptSigner } from "@/lib/rail/attester";
import { Icon } from "../../icons";
import { SimulatedBadge, StatusBadge } from "../../ui/badges";
import { CheckRow } from "../../ui/CheckRow";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { EmptyState } from "../../ui/EmptyState";
import { Button, ButtonLink, Card, CardHeader, Kicker, Skeleton } from "../../ui/primitives";
import { TxLink } from "../../ui/TxLink";
import { PaymentSkeleton } from "../skeletons";
import { BeneficiaryLabel, TimeLeft } from "../intent-ui";
import { StateTimeline } from "../StateTimeline";

const ID_RE = /^0x[0-9a-fA-F]{64}$/;

export default function IntentDetail() {
  const params = useParams<{ id: string }>();
  const raw = params?.id ?? "";
  const id = ID_RE.test(raw) ? (raw as Hex) : null;
  const intent = useIntent(id);

  if (!id || (intent.isSuccess && intent.data === null)) return <NotFound />;
  if (intent.isLoading || !intent.data) return <PaymentSkeleton />;
  return <IntentView intent={intent.data} />;
}

function NotFound() {
  return (
    <div className="py-10">
      <EmptyState
        icon="receiptCheck"
        title="404 · Payment not found"
        action={
          <ButtonLink href="/app" icon="arrowRight">
            Back to home
          </ButtonLink>
        }
      >
        We couldn’t find this payment. Check the link, or find it under Your payments on the home page.
      </EmptyState>
    </div>
  );
}

function IntentView({ intent }: { intent: Intent }) {
  const { address } = useAccount();
  const client = useFulfil();
  const now = useNow();
  const payout = usePayout(intent.id).data ?? null;
  const beneficiary = useBeneficiary(intent.beneficiaryHash).data;
  const [confirmCancel, setConfirmCancel] = useState(false);

  const isPayer = !!address && isAddressEqual(intent.payer, address);
  const s = intent.state;
  const challengeOver = intent.challengeEndsAt !== null && now >= intent.challengeEndsAt;
  const pastDeadline = now > intent.deadline;

  const confirm = useFulfilAction(() => client.confirmDelivery(intent.id), { success: "Thanks for confirming", successDetail: "The payment is complete and the operator has been paid." });
  const release = useFulfilAction(() => client.release(intent.id), { success: "Payment completed", successDetail: "The operator has been paid." });
  const refund = useFulfilAction(() => client.refundExpired(intent.id), { success: "Refunded", successDetail: "Your money is back, and the operator lost part of their deposit." });
  const cancel = useFulfilAction(() => client.cancelIntent(intent.id), { success: "Payment cancelled", successDetail: "Your tUSD8 is unlocked again." });

  const actions = [
    isPayer && s === "ProofSubmitted" && (
      <Button key="confirm" icon="check" loading={confirm.isPending} onClick={() => confirm.run()}>
        Confirm it arrived
      </Button>
    ),
    s === "ProofSubmitted" && challengeOver && (
      <Button key="release" variant={isPayer ? "secondary" : "primary"} icon="unlock" loading={release.isPending} onClick={() => release.run()}>
        Complete payment
      </Button>
    ),
    s === "Matched" && pastDeadline && (
      <Button key="refund" icon="refresh" loading={refund.isPending} onClick={() => refund.run()}>
        Get a refund
      </Button>
    ),
    isPayer && s === "Open" && (
      <Button key="cancel" variant="danger" icon="close" onClick={() => setConfirmCancel(true)}>
        Cancel payment
      </Button>
    ),
  ].filter(Boolean);

  const hint =
    s === "Open"
      ? "Waiting for an operator to take this payment."
      : s === "Matched"
        ? pastDeadline
          ? "The deadline passed without proof of payment. You can get a refund now."
          : "An operator is sending the money. Proof of payment must arrive before the deadline."
        : s === "ProofSubmitted"
          ? challengeOver
            ? "The review period is over. The payment can now be completed."
            : isPayer
              ? "Proof of payment checked. If the money arrived, confirm it now, or it completes on its own after the review period."
              : "Proof of payment checked. It completes once the review period ends."
          : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex animate-rise flex-wrap items-center gap-2 text-[12.5px] text-white/45 sm:hidden">
        <ButtonLink href="/app" variant="ghost" size="sm" icon="arrowRight" className="[&_svg]:rotate-180">
          Dashboard
        </ButtonLink>
        <span>/</span>
        <span className="font-mono">{shortHex(intent.id, 10, 6)}</span>
      </div>

      {/* ---------- header ---------- */}
      <Card className="relative animate-rise overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[radial-gradient(closest-side,rgba(207,255,138,.14),transparent)]" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <Kicker>Payment</Kicker>
            <p className="mt-4 font-display text-[clamp(30px,4vw,52px)] leading-none tracking-[-0.04em] text-white">
              {formatTusd8(intent.amount, { maxDecimals: 2 })}
              <span className="ml-2 font-sans text-[15px] tracking-normal text-white/45">tUSD8</span>
            </p>
            <p className="mt-3 text-[14px] text-white/60">
              {formatNgn(intent.localAmount)} to <BeneficiaryInline name={beneficiary?.accountName} />
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <StatusBadge state={intent.state} />
              <SimulatedBadge />
              <TimeLeft intent={intent} className="rounded-full bg-white/[.05] px-2.5 py-1" />
            </div>
          </div>
          {actions.length > 0 && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
        {hint && (
          <p aria-live="polite" className="relative mt-6 flex items-center gap-2.5 border-t border-white/[.07] pt-5 text-[13px] text-white/60">
            <Icon name="info" className="size-4 shrink-0 text-lime" />
            {hint}
          </p>
        )}
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)]">
        <Card className="animate-rise p-6 [animation-delay:60ms]">
          <CardHeader kicker="Progress" title="What’s happened so far" className="mb-5" />
          <StateTimeline intent={intent} payout={payout} now={now} />
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="animate-rise p-6 [animation-delay:100ms]">
            <CardHeader kicker="Details" title="Payment details" action={<SimulatedBadge />} className="mb-4" />
            <dl className="grid gap-0">
              <Row k="Recipient">
                <BeneficiaryLabel hash={intent.beneficiaryHash} withName />
              </Row>
              <Row k="Paid by">{RAIL_LABEL[intent.rail]}</Row>
              <Row k="Exchange rate">{formatNgn(intent.rate)} per tUSD8</Row>
              <Row k="Fee">{formatTusd8(intent.fee)} tUSD8</Row>
              <Row k="Sent by">
                <span className="font-mono text-[12.5px]">{shortHex(intent.payer)}</span>
                {isPayer && <span className="ml-2 text-[11px] text-lime">you</span>}
              </Row>
              {intent.agent && (
                <Row k="AI assistant">
                  <span className="font-mono text-[12.5px]">{shortHex(intent.agent)}</span>
                </Row>
              )}
              <Row k="Operator">
                {intent.operator ? <span className="font-mono text-[12.5px]">{shortHex(intent.operator)}</span> : <span className="text-white/40">Not taken yet</span>}
              </Row>
              <Row k="Deadline">{formatDateTime(intent.deadline)}</Row>
              {intent.penalty > BigInt(0) && <Row k="Operator penalty">{formatTusd8(intent.penalty)} tUSD8</Row>}
              <Row k="Private recipient ID">
                <span className="font-mono text-[11.5px] text-white/60" title={intent.beneficiaryHash}>
                  {shortHex(intent.beneficiaryHash, 10, 8)}
                </span>
              </Row>
            </dl>
          </Card>

          <ReceiptCard intent={intent} />
          <TxCard intent={intent} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        tone="danger"
        icon="close"
        title="Cancel this payment?"
        confirmLabel="Yes, cancel it"
        cancelLabel="Keep it"
        loading={cancel.isPending}
        onClose={() => setConfirmCancel(false)}
        onConfirm={async () => {
          await cancel.run();
          setConfirmCancel(false);
        }}
      >
        No operator has taken it yet, so your {formatTusd8(intent.amount)} tUSD8 will be unlocked. You can’t undo this.
      </ConfirmDialog>
    </div>
  );
}

function BeneficiaryInline({ name }: { name?: string }) {
  return name ? <span className="text-white">{name}</span> : <Skeleton className="inline-block h-4 w-24 align-middle" />;
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[.06] py-3 last:border-0">
      <dt className="shrink-0 text-[12.5px] text-white/45">{k}</dt>
      <dd className="min-w-0 text-right text-[13px] text-white">{children}</dd>
    </div>
  );
}

/* ---------- receipt verification ---------- */

function ReceiptCard({ intent }: { intent: Intent }) {
  const receipt = intent.receipt;
  return (
    <Card className="animate-rise p-6 [animation-delay:140ms]">
      <CardHeader kicker="Proof" title="Proof of payment" action={<SimulatedBadge />} className="mb-4" />
      {receipt ? (
        <ReceiptChecks intent={intent} receipt={receipt} />
      ) : (
        <EmptyState icon="receiptCheck" title="No proof yet" className="py-8">
          {intent.state === "Refunded" || intent.state === "Cancelled"
            ? "This payment ended without proof of payment."
            : "Once the operator pays out, a trusted checker confirms it and the proof appears here."}
        </EmptyState>
      )}
    </Card>
  );
}

function ReceiptChecks({ intent, receipt }: { intent: Intent; receipt: SignedReceipt }) {
  const signer = useQuery({
    queryKey: ["fulfil", "receipt-signer", receipt.signature],
    queryFn: () => recoverReceiptSigner(receipt),
    staleTime: Infinity,
  });
  // a receipt is "replayed" if any other intent carries the same receipt
  const all = useIntents({});
  const hash = receiptHash(receipt);
  const reusedBy = (all.data ?? []).filter((i) => i.id !== intent.id && i.receipt && receiptHash(i.receipt) === hash);

  const checks: { label: string; ok: boolean | null; detail: string }[] = [
    {
      label: "Signed by the trusted checker",
      ok: signer.data ? isAddressEqual(signer.data, MOCK_ATTESTER_ADDRESS) : null,
      detail: signer.data ? `Signed by ${shortHex(signer.data)}` : "Checking the signature…",
    },
    { label: "It’s for this payment", ok: receipt.intentId === intent.id, detail: shortHex(receipt.intentId, 10, 6) },
    { label: "The amount is right", ok: receipt.amount === intent.localAmount, detail: formatNgn(receipt.amount) },
    { label: "The currency is right", ok: receipt.currency === intent.currency, detail: receipt.currency },
    { label: "The payout method is right", ok: receipt.rail === intent.rail, detail: RAIL_LABEL[receipt.rail] },
    { label: "It went to the right person", ok: receipt.beneficiaryHash === intent.beneficiaryHash, detail: shortHex(receipt.beneficiaryHash, 10, 6) },
    {
      label: "It arrived in time",
      ok: intent.proofSubmittedAt !== null && intent.proofSubmittedAt <= intent.deadline,
      detail: intent.proofSubmittedAt ? `Received ${formatDateTime(intent.proofSubmittedAt)}, before the deadline` : "",
    },
    { label: "It hasn’t been used before", ok: all.isSuccess ? reusedBy.length === 0 : null, detail: "Used once, for this payment only" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 rounded-[18px] bg-white/[.03] p-4 text-[12.5px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]">
        <span className="text-white/45">Bank reference</span>
        <span className="text-right font-mono text-white">{receipt.payoutRef}</span>
        <span className="text-white/45">Paid at</span>
        <span className="text-right text-white">{formatDateTime(receipt.paidAt)}</span>
        <span className="text-white/45">Checked by</span>
        <span className="text-right font-mono text-white">{shortHex(receipt.attester)}</span>
      </div>
      <ul className="divide-y divide-white/[.06]">
        {checks.map((c) => (
          <CheckRow key={c.label} status={c.ok === null ? "pending" : c.ok ? "pass" : "fail"} label={c.label} detail={c.detail} />
        ))}
      </ul>
    </div>
  );
}

/* ---------- transactions ---------- */

const ACTION_LABEL: Record<IntentAction, string> = {
  approved: "tUSD8 approved",
  created: "Payment sent",
  accepted: "Operator took the job",
  receiptSubmitted: "Proof of payment added",
  deliveryConfirmed: "You confirmed it arrived",
  released: "Payment completed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

function TxCard({ intent }: { intent: Intent }) {
  const client = useFulfil();
  return (
    <Card className="animate-rise p-6 [animation-delay:180ms]">
      <CardHeader kicker="History" title="Activity log" className="mb-3" />
      <ul className="divide-y divide-white/[.06]">
        {[...intent.txs].reverse().map((tx) => (
          <li key={tx.txHash} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>
              <span className="block text-[13px] text-white">{ACTION_LABEL[tx.action]}</span>
              <span className="block font-mono text-[11px] text-white/40">
                {formatDateTime(tx.at)} · {shortHex(tx.by)}
              </span>
            </span>
            <TxLink hash={tx.txHash} mock={client.kind === "mock"} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
