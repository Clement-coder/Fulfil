"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAccount } from "wagmi";
import { getAddress, isAddressEqual, type Address } from "viem";
import { parseInvoice, runPolicyChecks, SAMPLE_INVOICES, type ExtractedInvoice } from "@/lib/agent/invoice";
import { formatNgn, formatTusd8, maskAccount, shortHex } from "@/lib/format";
import { mandateUsage } from "@/lib/fulfil/mandate";
import { getQuote } from "@/lib/fulfil/quote";
import {
  useFulfil,
  useFulfilAction,
  useIntents,
  useMandates,
  useMockTools,
  useNow,
  useSimulatedBank,
  useWalletBalances,
} from "@/lib/fulfil/react";
import { useApprovedRecipients } from "@/lib/local-store";
import { beneficiaryHashOf, SIM_BANKS } from "@/lib/rail/simulated-bank";
import { invoiceFieldsSchema, invoiceTextSchema, type InvoiceFields, type InvoiceFieldsInput } from "@/lib/validation/invoice";
import { lockAmountSchema } from "@/lib/validation/pay";
import { ngnAmountSchema } from "@/lib/validation/common";
import { Icon } from "../../icons";
import { Pill, SimulatedBadge } from "../../ui/badges";
import { CheckRow } from "../../ui/CheckRow";
import { Banner, Button, ButtonLink, Card, CardHeader, Checkbox, Field, Input, PageHeader, Select, Textarea } from "../../ui/primitives";
import { StepIndicator } from "../../ui/StepIndicator";
import { TxLink } from "../../ui/TxLink";
import { cx } from "../../ui/cx";
import { useAccountLookup } from "../BankLookup";

const DEADLINE_MINUTES = 60;
import { ProposalSkeleton } from "../skeletons";


export default function InvoicePayScreen() {
  const { address: owner } = useAccount();
  const [text, setText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState<{ text: string; invoice: ExtractedInvoice } | null>(null);
  const textCheck = invoiceTextSchema.safeParse({ text });
  const stale = extracted !== null && extracted.text !== text;

  const extract = async () => {
    if (!textCheck.success) return;
    setExtracting(true);
    // a beat for the "agent is reading" state; the real LLM call replaces parseInvoice
    const [invoice] = await Promise.all([parseInvoice(text), new Promise((r) => setTimeout(r, 900))]);
    setExtracted({ text, invoice });
    setExtracting(false);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setText((await file.text()).slice(0, 10_000));
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        n="05"
        kicker="Send money"
        title="Pay an invoice"
        lede="Paste an invoice and our AI fills in the payment for you. Before anything is sent, we check the bank details, your spending limits and the invoice for tricks."
        actions={<SimulatedBadge />}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        {/* ---------- invoice input ---------- */}
        <Card className="animate-rise p-5 sm:p-6">
          <CardHeader kicker="Step 1" title="Add the invoice" className="mb-5" />
          <div className="mb-4 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon="file" onClick={() => setText(SAMPLE_INVOICES.clean)}>
              Try a normal invoice
            </Button>
            <Button size="sm" variant="secondary" icon="alert" onClick={() => setText(SAMPLE_INVOICES.manipulated)}>
              Try a tricky invoice
            </Button>
            <label className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-[12px] px-3 text-[12.5px] font-medium text-white/85 ring-1 ring-inset ring-white/12 transition hover:bg-white/[.07] focus-within:outline-2 focus-within:outline-lime">
              <Icon name="upload" className="size-4" />
              Upload a .txt file
              <input type="file" accept=".txt,text/plain" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          </div>
          <Field
            label="Invoice text"
            htmlFor="invoice-text"
            error={text.length > 0 && !textCheck.success ? textCheck.error.issues[0]?.message : undefined}
            aside={<span className="font-mono text-[11px] text-white/40">{text.length.toLocaleString()} / 10,000</span>}
          >
            <Textarea
              id="invoice-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste the invoice here…"
              rows={14}
              aria-invalid={text.length > 0 && !textCheck.success}
            />
          </Field>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12.5px] text-white/45">{stale ? "The invoice changed. Read it again." : "The AI only suggests a payment. It can’t send money on its own."}</p>
            <Button icon="chipSpark" loading={extracting} disabled={!textCheck.success} onClick={extract}>
              {extracted ? "Read it again" : "Read invoice"}
            </Button>
          </div>
        </Card>

        {/* ---------- proposal + checks ---------- */}
        <div className="flex flex-col gap-6">
          {extracting ? (
            <>
              <div className="flex items-center gap-3 rounded-[18px] bg-lime/[.06] p-3.5 shadow-[inset_0_0_0_1px_rgba(207,255,138,.18)]">
                <span className="grid size-9 place-items-center rounded-[12px] bg-lime/15 text-lime">
                  <Icon name="chipSpark" className="size-[18px] animate-pulse" />
                </span>
                <p className="text-[13.5px] text-white/75">The AI is reading the invoice…</p>
              </div>
              <ProposalSkeleton />
            </>
          ) : extracted && !stale && owner ? (
            <Proposal key={extracted.text} owner={owner} invoice={extracted.invoice} />
          ) : (
            <Card className="grid min-h-[320px] place-items-center p-8 text-center">
              <div className="max-w-[360px]">
                <span className="mx-auto grid size-14 place-items-center rounded-[18px] bg-lime/10 text-lime shadow-[inset_0_0_0_1px_rgba(207,255,138,.2)]">
                  <Icon name="chipSpark" className="size-6" />
                </span>
                <p className="mt-5 font-display text-[18px] tracking-[-0.02em]">Nothing to check yet</p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-white/55">
                  Paste an invoice or try one of the examples, then press Read invoice. Try the tricky one to see it get blocked.
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   Proposal: editable fields → checks → lock
   ================================================================ */

function Proposal({ owner, invoice }: { owner: Address; invoice: ExtractedInvoice }) {
  const now = useNow();
  const mandates = useMandates(owner);
  const ownerIntents = useIntents({ payer: owner });
  const { recipients } = useApprovedRecipients(owner);
  const { spendable } = useWalletBalances();
  const activeMandates = (mandates.data ?? []).filter((m) => !m.revoked && m.expiresAt > now);
  const [agent, setAgent] = useState<string>("");
  const [confirmed, setConfirmed] = useState(false);
  const mandate = (mandates.data ?? []).find((m) => agent && isAddressEqual(m.agent, agent as Address)) ?? activeMandates[0] ?? null;

  const form = useForm<InvoiceFieldsInput, unknown, InvoiceFields>({
    resolver: zodResolver(invoiceFieldsSchema),
    mode: "onChange",
    defaultValues: {
      payeeName: invoice.payeeName,
      bankCode: invoice.bankCode,
      accountNumber: invoice.accountNumber,
      amount: invoice.amount,
      currency: invoice.currency as "NGN",
      dueDate: invoice.dueDate,
    },
  });
  const { register, control, formState } = form;
  const [payeeName, bankCode, accountNumber, amount] = useWatch({ control, name: ["payeeName", "bankCode", "accountNumber", "amount"] });
  const lookup = useAccountLookup(bankCode, accountNumber);
  const kobo = ngnAmountSchema.safeParse(amount);
  // re-quote every 30 s (quotes live 60 s) so the lock amount is always current
  const quotedAt = Math.floor(now / 30_000) * 30_000;
  const koboValue = kobo.success ? kobo.data : null;
  const quote = useMemo(() => (koboValue === null ? null : getQuote(koboValue, quotedAt)), [koboValue, quotedAt]);

  const approved = recipients.some((r) => /^\d{10}$/.test(accountNumber) && beneficiaryHashOf(r.salt, bankCode, accountNumber) === r.beneficiaryHash);
  const usage = mandate ? mandateUsage(ownerIntents.data ?? [], owner, mandate.agent, now) : BigInt(0);

  const policy =
    quote && formState.isValid && !lookup.loading
      ? runPolicyChecks({
          invoicePayee: payeeName,
          bankAccountName: lookup.accountName,
          approvedRecipient: approved,
          amount: quote.lockAmount,
          rail: "ngn-bank-sim",
          mandate,
          usage,
          flags: invoice.flags,
          now,
        })
      : null;

  const lockCheck = quote && spendable !== undefined ? lockAmountSchema(spendable).safeParse(quote.lockAmount) : null;
  const ready = !!policy && policy.verdict !== "blocked" && (policy.verdict === "ok" || confirmed) && !!lockCheck?.success;

  return (
    <>
      <Card className="animate-rise p-5 sm:p-6">
        <CardHeader kicker="Step 2" title="What the AI found" action={<Pill tone="lime">AI suggestion</Pill>} className="mb-5" />
        <form noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
          <Field label="Who the invoice is from" htmlFor="payeeName" error={formState.errors.payeeName?.message} className="sm:col-span-2">
            <Input id="payeeName" aria-invalid={!!formState.errors.payeeName} {...register("payeeName")} />
          </Field>
          <Field label="Bank" htmlFor="inv-bank" error={formState.errors.bankCode?.message}>
            <Select id="inv-bank" aria-invalid={!!formState.errors.bankCode} {...register("bankCode")}>
              <option value="">{invoice.bankName ? `Didn’t recognise “${invoice.bankName}”` : "Choose a bank"}</option>
              {SIM_BANKS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name} (simulated)
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Account number" htmlFor="inv-account" error={formState.errors.accountNumber?.message}>
            <Input
              id="inv-account"
              inputMode="numeric"
              maxLength={10}
              className="font-mono tracking-[0.12em]"
              aria-invalid={!!formState.errors.accountNumber}
              {...register("accountNumber")}
            />
          </Field>
          <Field label="Amount in naira" htmlFor="inv-amount" error={formState.errors.amount?.message}>
            <Input id="inv-amount" inputMode="decimal" aria-invalid={!!formState.errors.amount} {...register("amount")} />
          </Field>
          <Field label="Currency" htmlFor="inv-currency" error={formState.errors.currency?.message}>
            <Input id="inv-currency" readOnly aria-invalid={!!formState.errors.currency} {...register("currency")} />
          </Field>
          <Field label="Due date" htmlFor="inv-due" className="sm:col-span-2">
            <Input id="inv-due" {...register("dueDate")} />
          </Field>
        </form>

        {invoice.flags.length > 0 && (
          <div className="mt-5 rounded-[20px] bg-red/[.07] p-4 shadow-[inset_0_0_0_1px_rgba(255,59,31,.28)]">
            <p className="flex items-center gap-2 text-[13.5px] font-medium text-[#ff9a85]">
              <Icon name="alert" className="size-4" /> Instruction-like text found in the invoice
            </p>
            <ul className="mt-3 grid gap-2">
              {invoice.flags.map((f) => (
                <li key={f.id} className="text-[12.5px] text-white/70">
                  <span className="text-white">{f.label}</span>
                  <span className="mt-0.5 block font-mono text-[11.5px] text-white/45">“{f.excerpt}”</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card className="animate-rise p-5 sm:p-6 [animation-delay:60ms]">
        <CardHeader kicker="Step 3" title="Safety checks" action={<SimulatedBadge />} className="mb-4" />

        {mandates.isSuccess && activeMandates.length === 0 ? (
          <Banner
            tone="warn"
            icon="chipSpark"
            title="Set an AI spending limit first"
            action={
              <ButtonLink href="/app/settings" size="sm" icon="arrowRight">
                Set limits
              </ButtonLink>
            }
          >
            The AI can only pay within limits you choose: how much per payment, how much per day, and until when.
          </Banner>
        ) : (
          <Field label="AI spending limit" htmlFor="inv-agent" hint={mandate ? `Up to ${formatTusd8(mandate.perPaymentCap, { maxDecimals: 2 })} tUSD8 per payment · ${formatTusd8(mandate.dailyCap, { maxDecimals: 2 })} tUSD8 per day` : undefined}>
            <Select id="inv-agent" value={mandate?.agent ?? ""} onChange={(e) => setAgent(e.target.value)}>
              {activeMandates.map((m) => (
                <option key={m.agent} value={m.agent}>
                  AI assistant {shortHex(m.agent)}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="mt-4">
          {!policy ? (
            <p className="rounded-[18px] bg-white/[.03] p-4 text-[13px] text-white/55">
              {lookup.loading ? "Checking the account name…" : "Fix the highlighted details to run the checks."}
            </p>
          ) : (
            <>
              <ul className="divide-y divide-white/[.06]">
                {policy.checks.map((c) => (
                  <CheckRow key={c.id} status={c.status} label={c.label} detail={c.detail} />
                ))}
              </ul>
              <div className="mt-4" aria-live="polite">
                {policy.verdict === "blocked" ? (
                  <Banner tone="danger" icon="shieldCheck" title="Blocked for your safety">
                    Nothing was sent and no money moved.
                    <ul className="mt-2 list-disc space-y-1 pl-4">
                      {policy.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </Banner>
                ) : policy.verdict === "needs-confirmation" ? (
                  <Banner tone="warn" title="Please confirm">
                    <Checkbox
                      id="inv-confirm"
                      className="-mx-3.5 -mb-3.5 mt-1"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      label={`I’ve checked this payment to ${lookup.accountName ?? payeeName} (${maskAccount(accountNumber)}) and want to go ahead`}
                    />
                  </Banner>
                ) : (
                  <Banner tone="success" title="All checks passed">
                    This payment is within your limits and ready to send.
                  </Banner>
                )}
              </div>
            </>
          )}
        </div>
      </Card>

      {policy && policy.verdict !== "blocked" && quote && mandate && (
        <LockCard
          owner={owner}
          agent={mandate.agent}
          ready={ready}
          lockError={lockCheck && !lockCheck.success ? lockCheck.error.issues[0]?.message : undefined}
          quoteLock={quote.lockAmount}
          localAmount={quote.localAmount}
          fields={{ bankCode, accountNumber, accountName: lookup.accountName ?? "" }}
          rate={quote.rate}
          fee={quote.fee}
        />
      )}
    </>
  );
}

function LockCard({
  owner,
  agent,
  ready,
  lockError,
  quoteLock,
  localAmount,
  fields,
  rate,
  fee,
}: {
  owner: Address;
  agent: Address;
  ready: boolean;
  lockError?: string;
  quoteLock: bigint;
  localAmount: bigint;
  fields: { bankCode: string; accountNumber: string; accountName: string };
  rate: bigint;
  fee: bigint;
}) {
  const client = useFulfil();
  const mock = useMockTools();
  const bank = useSimulatedBank();
  const router = useRouter();
  const { recipients } = useApprovedRecipients(owner);

  const approve = useFulfilAction((amount: bigint) => client.approveTusd8(amount), { success: "tUSD8 approved" });
  const create = useFulfilAction(
    async () => {
      // reuse an approved recipient's salt so the beneficiary hash stays stable for them
      const known = recipients.find((r) => beneficiaryHashOf(r.salt, fields.bankCode, fields.accountNumber) === r.beneficiaryHash);
      const { beneficiaryHash, verifiedNameHash } = bank.registerBeneficiary({ ...fields, salt: known?.salt });
      // Phase 1: the agent runs in this browser. The real agent holds its own key and calls createIntentFor.
      return mock.as(getAddress(agent)).createIntentFor(owner, {
        amount: quoteLock,
        localAmount,
        currency: "NGN",
        rail: "ngn-bank-sim",
        rate,
        fee,
        beneficiaryHash,
        verifiedNameHash,
        deadline: client.now() + DEADLINE_MINUTES * 60_000,
      });
    },
    { success: "Payment sent", successDetail: "Your money is locked until the payout is proven." },
  );

  useEffect(() => {
    if (create.data) router.push(`/app/intents/${create.data.id}`);
  }, [create.data, router]);

  return (
    <Card className="animate-rise p-5 sm:p-6 [animation-delay:120ms]">
      <CardHeader kicker="Step 4" title="Send the payment" className="mb-4" />
      <div className="mb-5">
        <StepIndicator steps={["Approve", "Send"]} current={create.data ? 2 : approve.isSuccess ? 1 : 0} />
      </div>
      <p className="text-[13.5px] text-white/60">
        You’ll pay <span className="text-white">{formatTusd8(quoteLock)} tUSD8</span> so they get {formatNgn(localAmount)} within 1 hour. You approve the tUSD8, then the AI sends the payment within your limits.
      </p>
      {lockError && (
        <div className="mt-4">
          <Banner tone="danger" icon="coin" title="Not enough tUSD8">
            {lockError}
          </Banner>
        </div>
      )}
      {(approve.errorInfo || create.errorInfo) && (
        <p role="alert" className="mt-4 text-[12.5px] text-[#ff8a70]">
          {(create.errorInfo ?? approve.errorInfo)!.title}: {(create.errorInfo ?? approve.errorInfo)!.detail}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Button variant={approve.isSuccess ? "secondary" : "primary"} icon="check" loading={approve.isPending} disabled={!ready || approve.isSuccess} onClick={() => approve.run(quoteLock)}>
          {approve.isSuccess ? "Approved" : "Approve tUSD8"}
        </Button>
        <Button icon="chipSpark" loading={create.isPending} disabled={!ready || !approve.isSuccess || !!create.data} onClick={() => create.run()}>
          Send payment
        </Button>
      </div>
      {(approve.data || create.data) && (
        <div className={cx("mt-4 grid gap-1.5 text-[12px] text-white/50")}>
          {approve.data && (
            <span className="flex items-center gap-2">
              Approve <TxLink hash={approve.data.txHash} mock />
            </span>
          )}
          {create.data && (
            <span className="flex items-center gap-2">
              Create <TxLink hash={create.data.txHash} mock />
            </span>
          )}
        </div>
      )}
    </Card>
  );
}
