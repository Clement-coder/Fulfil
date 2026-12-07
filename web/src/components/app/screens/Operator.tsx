"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAccount } from "wagmi";
import type { Hex } from "viem";
import { formatNgn, formatTusd8, shortHex } from "@/lib/format";
import {
  useAttestation,
  useFulfil,
  useFulfilAction,
  useIntents,
  useMockTools,
  useNow,
  useOperator,
  usePayout,
  useSimulatedBank,
  useWalletBalances,
} from "@/lib/fulfil/react";
import { describeError } from "@/lib/fulfil/errors";
import type { Intent } from "@/lib/fulfil/types";
import { attestPayout, signReceipt } from "@/lib/rail/attester";
import { stakeSchema, withdrawSchema, type BondFormInput } from "@/lib/validation/bond";
import { Icon } from "../../icons";
import { Pill, SimulatedBadge, StatusBadge } from "../../ui/badges";
import { AmountInput } from "../../ui/AmountInput";
import { EmptyState } from "../../ui/EmptyState";
import { Banner, Button, ButtonLink, Card, CardHeader, Field, PageHeader, Segmented, Select, Spinner, StatTile } from "../../ui/primitives";
import { cx } from "../../ui/cx";
import { BeneficiaryLabel, TimeLeft } from "../intent-ui";
import { JobCardSkeleton, OpenRowsSkeleton } from "../skeletons";


export default function OperatorScreen() {
  const { address } = useAccount();
  const operator = useOperator(address);
  const open = useIntents({ state: ["Open"] });
  const mine = useIntents({ operator: address, state: ["Matched", "ProofSubmitted"] }, { enabled: !!address });
  const op = operator.data;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        n="04"
        kicker="Earn"
        title="Operator"
        lede="Deliver naira payouts for other people and earn a fee each time. Put down a deposit, take a payment, pay the recipient, then add the proof."
        actions={<SimulatedBadge />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Your deposit" icon="coinsShield" loading={!op} value={op ? `${formatTusd8(op.totalBond, { maxDecimals: 2 })}` : "—"} hint="Total tUSD8 you put down" />
        <StatTile label="In use" icon="lock" loading={!op} value={op ? formatTusd8(op.reservedBond, { maxDecimals: 2 }) : "—"} hint="Covering payouts in progress" />
        <StatTile label="Free" icon="unlock" loading={!op} value={op ? formatTusd8(op.availableBond, { maxDecimals: 2 }) : "—"} hint="Ready for new payouts or to withdraw" />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-6">
          <Card className="animate-rise p-5 sm:p-6">
            <CardHeader kicker="In progress" title="Your payouts" action={<SimulatedBadge />} className="mb-4" />
            {mine.isLoading ? (
              <JobCardSkeleton />
            ) : !mine.data?.length ? (
              <EmptyState icon="userCheck" title="No payouts in progress">
                Take a payment from the list below. Part of your deposit covers it until the payout is done.
              </EmptyState>
            ) : (
              <ul className="grid gap-3">
                {mine.data.map((i) => (
                  <JobCard key={i.id} intent={i} />
                ))}
              </ul>
            )}
          </Card>

          <Card className="animate-rise p-5 sm:p-6 [animation-delay:60ms]">
            <CardHeader kicker="Available" title="Payments waiting for an operator" className="mb-4" />
            {open.isLoading ? (
              <OpenRowsSkeleton />
            ) : !open.data?.length ? (
              <EmptyState
                icon="receiptCheck"
                title="Nothing to take right now"
                action={
                  <ButtonLink href="/app/pay" variant="secondary" icon="send">
                    Create a test payment
                  </ButtonLink>
                }
              >
                New payments show up here as people send money.
              </EmptyState>
            ) : (
              <ul className="grid gap-2">
                {open.data.map((i) => (
                  <OpenIntentRow key={i.id} intent={i} available={op?.availableBond ?? BigInt(0)} />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6 xl:sticky xl:top-[100px]">
          <BondCard available={op?.availableBond} />
          {op && (
            <Card className="p-5">
              <CardHeader kicker="Your record" title="Stats" className="mb-3" />
              <dl className="grid grid-cols-2 gap-3 text-[13px]">
                {[
                  ["Delivered", op.stats.completed],
                  ["Refunded", op.stats.refunded],
                  ["Paid to you", `${formatTusd8(op.stats.volume, { maxDecimals: 2 })} tUSD8`],
                  ["Deposit lost", `${formatTusd8(op.stats.penalties, { maxDecimals: 2 })} tUSD8`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-[16px] bg-white/[.03] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">{k}</dt>
                    <dd className="mt-1 text-white">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
          <DemoTools jobs={(mine.data ?? []).filter((i) => i.state === "Matched")} />
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   Open intents
   ================================================================ */

function OpenIntentRow({ intent, available }: { intent: Intent; available: bigint }) {
  const client = useFulfil();
  const now = useNow();
  const accept = useFulfilAction(() => client.acceptIntent(intent.id), {
    success: "Payment taken",
    successDetail: "Part of your deposit now covers it. Send the money next.",
  });
  const short = intent.amount > available ? intent.amount - available : BigInt(0);
  const expired = now > intent.deadline;
  const reason = expired ? "Deadline passed" : short > BigInt(0) ? `Add ${formatTusd8(short, { maxDecimals: 2 })} more deposit` : null;

  return (
    <li className="flex flex-wrap items-center gap-4 rounded-[20px] bg-white/[.025] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]">
      <div className="min-w-[150px] flex-1">
        <Link href={`/app/intents/${intent.id}`} className="font-mono text-[12.5px] text-white/70 hover:text-lime">
          {shortHex(intent.id)}
        </Link>
        <p className="mt-1 font-display text-[17px] tracking-[-0.02em] text-white">{formatTusd8(intent.amount, { maxDecimals: 2 })} tUSD8</p>
        <p className="text-[12px] text-white/45">
          Pay out {formatNgn(intent.localAmount)} · fee {formatTusd8(intent.fee, { maxDecimals: 2 })}
        </p>
      </div>
      <div className="min-w-[140px]">
        <BeneficiaryLabel hash={intent.beneficiaryHash} />
        <TimeLeft intent={intent} className="mt-1" />
      </div>
      <div className="flex flex-col items-end gap-1">
        <Button size="sm" icon="check" disabled={!!reason} loading={accept.isPending} onClick={() => accept.run()} aria-describedby={reason ? `why-${intent.id}` : undefined}>
          Take payment
        </Button>
        {reason && (
          <span id={`why-${intent.id}`} className="text-[11.5px] text-yellow">
            {reason}
          </span>
        )}
      </div>
    </li>
  );
}

/* ================================================================
   Active jobs: payout → attestation → receipt
   ================================================================ */

function JobCard({ intent }: { intent: Intent }) {
  const client = useFulfil();
  const bank = useSimulatedBank();
  const payout = usePayout(intent.id).data ?? null;
  const attestation = useAttestation(intent.id).data ?? null;
  const proven = intent.state === "ProofSubmitted";

  const sendPayout = useFulfilAction(async () => bank.sendPayout(intent, client.now()), {
    success: "Money sent (simulated)",
    successDetail: "No real money moved. Get the proof of payment next.",
  });
  const attest = useFulfilAction(
    async () => {
      const p = bank.getPayout(intent.id);
      if (!p) throw new Error("Send the money first.");
      const receipt = await attestPayout(p, intent.rail);
      bank.saveAttestation(receipt);
      return receipt;
    },
    { success: "Proof of payment ready" },
  );
  const submit = useFulfilAction(() => client.submitReceipt(intent.id, attestation!), {
    success: "Proof added",
    successDetail: "The review period has started.",
  });

  const steps = [
    {
      label: "Send the money",
      done: !!payout,
      detail: payout ? `Bank reference ${payout.payoutRef}` : `Pay ${formatNgn(intent.localAmount)} to the recipient (simulated)`,
      button: (
        <Button size="sm" icon="bank" loading={sendPayout.isPending} disabled={!!payout || proven} onClick={() => sendPayout.run()}>
          Send money
        </Button>
      ),
    },
    {
      label: "Get proof of payment",
      done: !!attestation || proven,
      detail: attestation ? `Signed by ${shortHex(attestation.attester)}` : "A trusted checker confirms what the bank paid",
      button: (
        <Button size="sm" icon="sign" loading={attest.isPending} disabled={!payout || !!attestation || proven} onClick={() => attest.run()}>
          Get proof
        </Button>
      ),
    },
    {
      label: "Add the proof",
      done: proven,
      detail: proven ? "Checked and accepted" : "We check it matches this payment exactly",
      button: (
        <Button size="sm" icon="receiptCheck" loading={submit.isPending} disabled={!attestation || proven} onClick={() => submit.run()}>
          Add proof
        </Button>
      ),
    },
  ];
  const err = sendPayout.errorInfo ?? attest.errorInfo ?? submit.errorInfo;

  return (
    <li className="rounded-[22px] bg-white/[.025] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/app/intents/${intent.id}`} className="font-mono text-[12.5px] text-white/70 hover:text-lime">
            {shortHex(intent.id)} →
          </Link>
          <p className="mt-1 font-display text-[18px] tracking-[-0.02em]">
            {formatNgn(intent.localAmount)} <span className="text-[13px] text-white/45">for {formatTusd8(intent.amount, { maxDecimals: 2 })} tUSD8</span>
          </p>
          <div className="mt-1.5">
            <BeneficiaryLabel hash={intent.beneficiaryHash} withName />
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusBadge state={intent.state} />
          <TimeLeft intent={intent} />
        </div>
      </div>
      <ol className="mt-4 grid gap-2">
        {steps.map((st, i) => (
          <li key={st.label} className="flex flex-wrap items-center gap-3 rounded-[16px] bg-black/30 p-3">
            <span
              className={cx(
                "grid size-8 shrink-0 place-items-center rounded-[11px] font-mono text-[11px]",
                st.done ? "bg-lime text-[#0b0b0b]" : "bg-white/[.06] text-white/50",
              )}
            >
              {st.done ? <Icon name="check" className="size-4" strokeWidth={2.4} /> : `0${i + 1}`}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-white">{st.label}</span>
              <span className="block truncate text-[11.5px] text-white/45">{st.detail}</span>
            </span>
            {!st.done && st.button}
          </li>
        ))}
      </ol>
      {err && (
        <p role="alert" className="mt-3 flex items-center gap-2 text-[12.5px] text-[#ff8a70]">
          <Icon name="alert" className="size-4" /> {err.title}: {err.detail}
        </p>
      )}
      {proven && (
        <p className="mt-3 text-[12.5px] text-white/50">
          Proof accepted. You get paid when the review period ends, or sooner if the sender confirms the money arrived.
        </p>
      )}
    </li>
  );
}

/* ================================================================
   Bond stake / withdraw
   ================================================================ */

function BondCard({ available }: { available: bigint | undefined }) {
  const [mode, setMode] = useState<"stake" | "withdraw">("stake");
  const { spendable } = useWalletBalances();
  return (
    <Card className="animate-rise p-5 [animation-delay:80ms]">
      <CardHeader kicker="Deposit" title="Your deposit" className="mb-4" />
      <Segmented
        label="Deposit action"
        value={mode}
        onChange={setMode}
        options={[
          { value: "stake", label: "Add" },
          { value: "withdraw", label: "Withdraw" },
        ]}
      />
      <div className="mt-5">
        {mode === "stake" ? (
          <BondForm key="stake" mode="stake" max={spendable} />
        ) : (
          <BondForm key="withdraw" mode="withdraw" max={available} />
        )}
      </div>
    </Card>
  );
}

function BondForm({ mode, max }: { mode: "stake" | "withdraw"; max: bigint | undefined }) {
  const client = useFulfil();
  const ceiling = max ?? BigInt(0);
  const schema = mode === "stake" ? stakeSchema(ceiling) : withdrawSchema(ceiling);
  const form = useForm<BondFormInput, unknown, { amount: bigint }>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { amount: "" },
  });
  const action = useFulfilAction(
    (amount: bigint) => (mode === "stake" ? client.stakeBond(amount) : client.withdrawBond(amount)),
    { success: mode === "stake" ? "Deposit added" : "Deposit withdrawn" },
  );
  const err = form.formState.errors.amount?.message;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async ({ amount }) => {
        const r = await action.run(amount);
        if (r) form.reset({ amount: "" });
      })}
    >
      <Field
        label={mode === "stake" ? "How much to add" : "How much to withdraw"}
        htmlFor={`bond-${mode}`}
        error={err}
        hint={
          max === undefined
            ? "Loading…"
            : mode === "stake"
              ? `${formatTusd8(ceiling, { maxDecimals: 2 })} tUSD8 free in your wallet`
              : `${formatTusd8(ceiling, { maxDecimals: 2 })} tUSD8 free to withdraw`
        }
      >
        <AmountInput
          id={`bond-${mode}`}
          currency="tUSD8"
          placeholder="0.00"
          aria-invalid={!!err}
          onMax={max === undefined ? undefined : () => form.setValue("amount", formatTusd8(ceiling).replace(/,/g, ""), { shouldValidate: true })}
          {...form.register("amount")}
        />
      </Field>
      {action.errorInfo && (
        <p role="alert" className="text-[12.5px] text-[#ff8a70]">
          {action.errorInfo.title}: {action.errorInfo.detail}
        </p>
      )}
      <Button type="submit" block icon={mode === "stake" ? "lock" : "unlock"} loading={action.isPending} disabled={!form.formState.isValid || max === undefined}>
        {mode === "stake" ? "Add deposit" : "Withdraw deposit"}
      </Button>
    </form>
  );
}

/* ================================================================
   Demo tools: drive the rejection scenes against the mock client
   ================================================================ */

type DemoResult = { tone: "danger" | "success" | "warn"; title: string; detail: string; intentId?: Hex } | null;

function DemoTools({ jobs }: { jobs: Intent[] }) {
  const mock = useMockTools();
  const [open, setOpen] = useState(false);
  const [jobId, setJobId] = useState<string>("");
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<DemoResult>(null);
  const job = useMemo(() => jobs.find((j) => j.id === jobId) ?? jobs[0] ?? null, [jobs, jobId]);
  const submitAction = useFulfilAction((id: Hex, receipt: Parameters<typeof mock.submitReceipt>[1]) => mock.submitReceipt(id, receipt));

  const run = async (name: string, fn: () => Promise<DemoResult>) => {
    setBusy(name);
    setResult(null);
    try {
      setResult(await fn());
    } catch (e) {
      const d = describeError(e);
      setResult({ tone: "danger", title: `Blocked: ${d.title}`, detail: d.code ? `${d.detail} Code: ${d.code}` : d.detail, intentId: job?.id });
    } finally {
      setBusy(null);
    }
  };

  const wrongAmount = () =>
    run("wrong", async () => {
      const payout = mock.bank.getPayout(job!.id) ?? mock.bank.sendPayout(job!, mock.now());
      const tampered = await signReceipt({
        intentId: job!.id,
        amount: payout.amount + BigInt(100_000), // ₦1,000 more than was paid
        currency: payout.currency,
        rail: job!.rail,
        beneficiaryHash: payout.beneficiaryHash,
        payoutRef: payout.payoutRef,
        paidAt: payout.paidAt,
      });
      await submitAction.mutateAsync([job!.id, tampered]);
      return { tone: "warn", title: "Unexpectedly accepted", detail: "The proof was accepted." };
    });

  const replay = () =>
    run("replay", async () => {
      const used = (await mock.usedReceipts()).find((r) => r.intentId !== job!.id);
      if (!used) return { tone: "warn", title: "No used proof yet", detail: "Finish one payout from start to end first, then try reusing its proof here." };
      await submitAction.mutateAsync([job!.id, used]);
      return { tone: "warn", title: "Unexpectedly accepted", detail: "The reused proof was accepted." };
    });

  const skip = () =>
    run("skip", async () => {
      const wait = job!.deadline - mock.now() + 1_000;
      if (wait > 0) await mock.advanceTime(wait);
      submitAction.reset();
      return {
        tone: "success",
        title: "Deadline passed",
        detail: "We skipped ahead past the deadline with no payout. The sender can now get a refund, and the operator loses part of their deposit.",
        intentId: job!.id,
      };
    });

  return (
    <Card className="overflow-hidden shadow-[inset_0_0_0_1px_rgba(248,211,91,.28)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="demo-tools"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 p-5 text-left"
      >
        <span className="grid size-10 place-items-center rounded-[13px] bg-yellow/14 text-yellow">
          <Icon name="bolt" className="size-5" />
        </span>
        <span className="flex-1">
          <span className="flex items-center gap-2 text-[14px] font-medium text-white">
            Demo tools <Pill tone="warn">Testing only</Pill>
          </span>
          <span className="block text-[12px] text-white/45">Try the safety checks on purpose</span>
        </span>
        <Icon name="chevronDown" className={cx("size-4 text-white/50 transition-transform duration-300", open && "rotate-180")} strokeWidth={2} />
      </button>
      <div className={cx("grid transition-[grid-template-rows] duration-500 ease-[var(--ease-soft)]", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div id="demo-tools" className="overflow-hidden" inert={!open}>
          <div className="flex flex-col gap-3 border-t border-white/[.07] p-5">
            {jobs.length === 0 ? (
              <p className="text-[13px] text-white/55">Take a payment first. These tools act on one of your payouts in progress.</p>
            ) : (
              <>
                <Field label="Payout" htmlFor="demo-job">
                  <Select id="demo-job" value={job?.id ?? ""} onChange={(e) => setJobId(e.target.value)}>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {shortHex(j.id)} · {formatNgn(j.localAmount)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <DemoButton busy={busy === "wrong"} disabled={!!busy} onClick={wrongAmount} icon="receiptCheck" title="Send proof with the wrong amount" body="The proof claims ₦1,000 more than was paid" />
                <DemoButton busy={busy === "replay"} disabled={!!busy} onClick={replay} icon="refresh" title="Reuse an old proof" body="Try a proof that another payment already used" />
                <DemoButton busy={busy === "skip"} disabled={!!busy} onClick={skip} icon="clock" title="Skip the payout (let the deadline pass)" body="Jump ahead in time past the deadline" />
              </>
            )}
            {result && (
              <div aria-live="polite">
                <Banner
                  tone={result.tone}
                  title={result.title}
                  action={
                    result.intentId ? (
                      <ButtonLink href={`/app/intents/${result.intentId}`} size="sm" variant="secondary">
                        Open payment
                      </ButtonLink>
                    ) : undefined
                  }
                >
                  {result.detail}
                </Banner>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function DemoButton({
  busy,
  disabled,
  onClick,
  icon,
  title,
  body,
}: {
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
  icon: "receiptCheck" | "refresh" | "clock";
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-3 rounded-[16px] bg-white/[.03] p-3 text-left shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)] transition hover:bg-yellow/[.06] hover:shadow-[inset_0_0_0_1px_rgba(248,211,91,.3)] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-white/[.06] text-yellow">
        {busy ? <Spinner /> : <Icon name={icon} className="size-[18px]" />}
      </span>
      <span>
        <span className="block text-[13px] text-white">{title}</span>
        <span className="block text-[11.5px] text-white/45">{body}</span>
      </span>
    </button>
  );
}
