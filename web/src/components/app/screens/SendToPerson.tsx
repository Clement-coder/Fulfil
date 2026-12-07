"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAccount } from "wagmi";
import { USDC } from "@/lib/chain";
import { formatNgn, formatUsdc, maskAccount } from "@/lib/format";
import { getQuote } from "@/lib/fulfil/quote";
import { useFulfil, useFulfilAction, useNow, useSimulatedBank, useWalletBalances } from "@/lib/fulfil/react";
import { RAIL_LABEL, type Quote } from "@/lib/fulfil/types";
import { bankName, beneficiaryHashOf, newSalt, SIM_BANKS } from "@/lib/rail/simulated-bank";
import { DEMO_DEADLINE_MINUTES, isDemoMode } from "@/lib/validation/common";
import { lockAmountSchema, payDetailsSchema, reviewSchema, type PayDetails, type PayDetailsInput } from "@/lib/validation/pay";
import type { Hex } from "viem";
import { Icon } from "../../icons";
import { SimulatedBadge } from "../../ui/badges";
import { AmountInput } from "../../ui/AmountInput";
import { Field, Input as TextInput, Select as SelectInput } from "../../ui/primitives";
import { Banner, Button, Card, CardHeader, Kicker } from "../../ui/primitives";
import { useApprovedRecipients, type ApprovedRecipient } from "@/lib/local-store";
import { LookupStatus, useAccountLookup } from "../BankLookup";
import { useToast } from "../../ui/Toaster";

const STEPS = [
  { n: "01", label: "Choose person" },
  { n: "02", label: "Details" },
  { n: "03", label: "Review" },
] as const;

export default function SendToPersonScreen() {
  const { address } = useAccount();
  const router = useRouter();
  const client = useFulfil();
  const bank = useSimulatedBank();
  const toast = useToast();
  const { usdc: rawUsdc, spendable } = useWalletBalances();
  const { recipients, add: addRecipient } = useApprovedRecipients(address);
  const now = useNow();

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [picked, setPicked] = useState<ApprovedRecipient | null>(null);
  const [details, setDetails] = useState<PayDetails | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteKey, setQuoteKey] = useState(0);
  const [saveRecipient, setSaveRecipient] = useState(true);

  const refreshQuote = () => {
    if (details) setQuote(getQuote(details.amount, Date.now(), details.currency));
    setQuoteKey((k) => k + 1);
  };
  useEffect(() => {
    setQuote(details ? getQuote(details.amount, Date.now(), details.currency) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details?.amount, details?.currency]);

  const salt = useMemo<Hex>(() => newSalt(), [quoteKey]);
  const beneficiaryHash = useMemo<Hex | null>(() => {
    if (!details) return null;
    return beneficiaryHashOf(salt, details.bankCode, details.accountNumber);
  }, [details, salt]);

  const submit = useFulfilAction(async () => {
    if (!address || !details || !quote || !beneficiaryHash) throw new Error("Missing payment details.");
    const b = bank.registerBeneficiary({ bankCode: details.bankCode, accountNumber: details.accountNumber, accountName: details.verifiedName, salt });
    const { id } = await client.createIntent({
      amount: quote.lockAmount,
      localAmount: details.amount,
      currency: details.currency,
      rail: details.rail,
      rate: quote.rate,
      fee: quote.fee,
      beneficiaryHash,
      verifiedNameHash: b.verifiedNameHash,
      deadline: Date.now() + details.deadlineMinutes * 60_000,
    });
    await client.approveUsdc(quote.lockAmount);
    if (saveRecipient && address) {
      const existing = recipients.some((r) => r.beneficiaryHash === beneficiaryHash);
      if (!existing) {
        addRecipient({
          id: beneficiaryHash,
          label: details.verifiedName || "Saved person",
          bankName: bankName(details.bankCode),
          mask: maskAccount(details.accountNumber),
          salt,
          beneficiaryHash,
          createdAt: client.now(),
        });
        toast({ kind: "success", title: "Saved to Trusted people", detail: `${details.verifiedName || "Person"} added.` });
      }
    }
    router.push(`/app/pay/${id}`);
  });

  if (rawUsdc === undefined) {
    return (
      <div className="grid gap-8">
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="p-6 sm:p-8">
            <div className="grid gap-3">
              <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
              <div className="h-9 w-56 animate-pulse rounded bg-white/10" />
            </div>
          </Card>
          <div className="hidden xl:block" />
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      <div>
        <Kicker>Send to a person</Kicker>
        <h1 className="mt-3 text-[clamp(2.4rem,5.2vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.06em] text-white">
          Pay friends, family, or sellers.
        </h1>
        <p className="mt-4 max-w-[62ch] text-[16px] leading-7 text-white/60">
          Send USDC from your wallet to someone in Nigeria. They receive NGN in their bank account (simulated rail for now). Pick a saved person or enter their bank details.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <span
            key={s.n}
            className={
              i === step
                ? "inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white"
                : i < step
                  ? "inline-flex items-center gap-2 rounded-full bg-lime/10 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-lime"
                  : "inline-flex items-center gap-2 rounded-full bg-white/[.04] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/45"
            }
          >
            <span className="text-white/40">{s.n}</span> {s.label}
          </span>
        ))}
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-6">
          {step === 0 && (
            <Card className="p-6 sm:p-8">
              <CardHeader kicker="Step 1 of 3" title="Who are you paying?" />
              <p className="mt-2 text-[13.5px] text-white/60">Choose a saved person, or enter new bank details.</p>
              {recipients.length === 0 ? (
                <div className="mt-6 rounded-[22px] border border-dashed border-white/10 p-8 text-center">
                  <div className="mx-auto grid size-14 place-items-center rounded-[18px] bg-lime/10 text-lime">
                    <Icon name="send" className="size-7" />
                  </div>
                  <h3 className="mt-5 text-[20px] font-medium tracking-[-0.03em] text-white">No saved people yet</h3>
                  <p className="mx-auto mt-2 max-w-[46ch] text-[14px] leading-6 text-white/55">
                    Add someone in Settings → Trusted people, or continue to enter their bank details now.
                  </p>
                  <div className="mt-6 flex justify-center">
                    <Button onClick={() => setStep(1)}>Enter details</Button>
                  </div>
                </div>
              ) : (
                <>
                  <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                    {recipients.map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => setPicked(r)}
                          className={
                            picked?.id === r.id
                              ? "flex w-full items-center gap-3 rounded-[16px] bg-lime/10 px-4 py-4 text-left shadow-[inset_0_0_0_1px_rgba(207,255,138,.4)]"
                              : "flex w-full items-center gap-3 rounded-[16px] bg-white/[.02] px-4 py-4 text-left shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] hover:bg-white/[.04]"
                          }
                        >
                          <span className="grid size-11 place-items-center rounded-full bg-[#d9f99d]/15 font-mono text-[12px] text-[#ecfccb]">
                            {r.label.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] text-white">{r.label}</span>
                            <span className="block truncate text-[12.5px] text-white/50">
                              {r.bankName} · {r.mask}
                            </span>
                          </span>
                          {picked?.id === r.id && <Icon name="check" className="size-5 shrink-0 text-lime" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <Button variant="ghost" onClick={() => setStep(1)}>
                      Or enter new details
                    </Button>
                    <Button disabled={!picked} onClick={() => setStep(1)}>
                      Continue
                    </Button>
                  </div>
                </>
              )}
            </Card>
          )}

          {step === 1 && (
            <PersonDetailsStep
              initial={picked}
              onBack={() => setStep(0)}
              onContinue={(d) => {
                setDetails(d);
                setStep(2);
              }}
            />
          )}

          {step === 2 && details && quote && beneficiaryHash && (
            <PersonReviewStep
              details={details}
              quote={quote}
              beneficiaryHash={beneficiaryHash}
              spendable={spendable}
              onBack={() => setStep(1)}
              onRefresh={refreshQuote}
              onSubmit={submit.run}
              pending={submit.isPending}
              saveRecipient={saveRecipient}
              onSaveRecipientChange={setSaveRecipient}
              alreadySaved={recipients.some((r) => r.beneficiaryHash === beneficiaryHash)}
            />
          )}
        </div>
        {step === 2 && quote && details ? (
          <PersonAside quote={quote} details={details} />
        ) : (
          <div className="hidden xl:block" />
        )}
      </div>
    </div>
  );
}

function PersonDetailsStep({
  initial,
  onBack,
  onContinue,
}: {
  initial: ApprovedRecipient | null;
  onBack: () => void;
  onContinue: (d: PayDetails) => void;
}) {
  const form = useForm<PayDetailsInput, unknown, PayDetails>({
    resolver: zodResolver(payDetailsSchema(isDemoMode())),
    mode: "onChange",
    defaultValues: initial
      ? {
          bankCode: SIM_BANKS.find((b) => b.name === initial.bankName)?.code ?? "",
          accountNumber: "",
          amount: "",
          currency: "NGN",
          rail: "ngn-bank-sim",
          verifiedName: "",
          deadlineMinutes: isDemoMode() ? DEMO_DEADLINE_MINUTES : 1440,
        }
      : {
          bankCode: "",
          accountNumber: "",
          amount: "",
          currency: "NGN",
          rail: "ngn-bank-sim",
          verifiedName: "",
          deadlineMinutes: isDemoMode() ? DEMO_DEADLINE_MINUTES : 1440,
        },
  });
  const { register, control, handleSubmit, setValue, formState: { errors, isValid } } = form;
  const bankCode = useWatch({ control, name: "bankCode" });
  const accountNumber = useWatch({ control, name: "accountNumber" });
  const lookup = useAccountLookup(bankCode, accountNumber);

  useEffect(() => {
    setValue("verifiedName", lookup.accountName ?? "", { shouldValidate: true });
  }, [lookup.accountName, setValue]);

  return (
    <Card className="p-6 sm:p-8">
      <CardHeader kicker="Step 2 of 3" title="Payment details" />
      <p className="mt-2 text-[13.5px] text-white/60">
        {initial
          ? `Sending to ${initial.label}. Confirm their bank account by entering the full account number (saved as ${initial.mask}).`
          : "Send NGN to a bank account (simulated rail). Enter their bank details."}
      </p>
      <form className="mt-8 grid gap-6" onSubmit={handleSubmit((d) => onContinue(d))}>
        {initial ? (
          <div className="rounded-[18px] bg-white/[.03] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/40">Saved recipient</p>
            <p className="mt-1 text-[15px] text-white">{initial.label}</p>
            <p className="mt-1 text-[13px] text-white/60">
              {initial.bankName} · {initial.mask}
            </p>
          </div>
        ) : (
          <Field label="Bank" htmlFor="bankCode" error={errors.bankCode?.message}>
            <SelectInput id="bankCode" aria-invalid={!!errors.bankCode} {...register("bankCode")}>
              <option value="">Select a bank</option>
              {SIM_BANKS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
        <Field label="Account number (confirm)" htmlFor="accountNumber" error={errors.accountNumber?.message} hint="10 digits. We’ll look up the name to be sure it matches.">
          <TextInput
            id="accountNumber"
            inputMode="numeric"
            placeholder="0000000000"
            aria-invalid={!!errors.accountNumber}
            {...register("accountNumber", { onChange: (e) => (e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10)) })}
          />
        </Field>
        <LookupStatus lookup={lookup} accountNumber={accountNumber ?? ""} />
        <Field label="Amount (NGN)" htmlFor="amount" error={errors.amount?.message}>
          <AmountInput id="amount" currency="NGN" placeholder="0.00" aria-invalid={!!errors.amount} {...register("amount")} />
        </Field>
        <Field label="Deadline (minutes)" htmlFor="deadlineMinutes" error={errors.deadlineMinutes?.message}>
          <TextInput id="deadlineMinutes" type="number" min={1} aria-invalid={!!errors.deadlineMinutes} {...register("deadlineMinutes")} />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="ghost" onClick={onBack}>
            Back
          </Button>
          <Button type="submit" disabled={!isValid || lookup.loading}>
            Review payment
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PersonReviewStep({
  details,
  quote,
  beneficiaryHash,
  spendable,
  onBack,
  onRefresh,
  onSubmit,
  pending,
  saveRecipient,
  onSaveRecipientChange,
  alreadySaved,
}: {
  details: PayDetails;
  quote: Quote;
  beneficiaryHash: Hex;
  spendable: bigint | undefined;
  onBack: () => void;
  onRefresh: () => void;
  onSubmit: () => void;
  pending: boolean;
  saveRecipient: boolean;
  onSaveRecipientChange: (v: boolean) => void;
  alreadySaved: boolean;
}) {
  const now = useNow();
  const expired = now >= quote.expiresAt;
  const secondsLeft = Math.max(0, Math.ceil((quote.expiresAt - now) / 1000));
  const [confirmed, setConfirmed] = useState(false);
  const reviewOk = reviewSchema(now).safeParse({ quoteExpiresAt: quote.expiresAt, confirmBeneficiary: confirmed }).success;
  const lockOk = spendable === undefined ? false : lockAmountSchema(spendable).safeParse(quote.lockAmount).success;
  const canSend = reviewOk && lockOk && !expired;

  return (
    <Card className="p-6 sm:p-8">
      <CardHeader kicker="Step 3 of 3" title="Review before sending" />
      <p className="mt-2 text-[13.5px] text-white/60">Sending {formatNgn(details.amount)} to {details.verifiedName || "this recipient"} ({bankName(details.bankCode)}).</p>
      <div className="mt-6 grid gap-4">
        <div className="rounded-[22px] bg-white/[.03] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-white/50">Price lock</span>
            <span className={expired ? "text-orange" : "text-lime"}>{expired ? "Expired" : `${secondsLeft}s left`}</span>
          </div>
          <div className="mt-2 text-[13px] text-white/70">
            You pay ~{formatUsdc(quote.lockAmount, { maxDecimals: 2 })} {USDC.symbol} now (locked in escrow). Recipient gets ~{formatNgn(quote.localAmount)}.
          </div>
          {expired && (
            <Button size="sm" variant="ghost" className="mt-3" onClick={onRefresh}>
              Refresh price
            </Button>
          )}
        </div>
        <label className="flex items-start gap-3 text-[13px] text-white/70">
          <input type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          I confirm the recipient details are correct.
        </label>
        {!alreadySaved && (
          <label className="flex items-start gap-3 text-[13px] text-white/70">
            <input type="checkbox" className="mt-1" checked={saveRecipient} onChange={(e) => onSaveRecipientChange(e.target.checked)} />
            Save this person to Trusted people (Settings)
          </label>
        )}
        {alreadySaved && <p className="text-[12.5px] text-white/45">This person is already in your Trusted people.</p>}
        {spendable !== undefined && quote.lockAmount > spendable && (
          <Banner tone="warn" title="Not enough balance">{`You need ${formatUsdc(quote.lockAmount)} ${USDC.symbol} available.`}</Banner>
        )}
        <div className="flex flex-wrap gap-3">
          <Button variant="ghost" onClick={onBack} disabled={pending}>
            Back
          </Button>
          <Button onClick={onSubmit} disabled={!canSend || pending}>
            {pending ? "Sending…" : "Send payment"}
          </Button>
        </div>
        <p className="text-[11.5px] text-white/40">Beneficiary hash (demo): {beneficiaryHash.slice(0, 18)}…</p>
      </div>
    </Card>
  );
}

function PersonAside({ quote, details }: { quote: Quote; details: PayDetails }) {
  const rows: [string, string][] = [
    ["They receive", formatNgn(quote.localAmount)],
    ["You pay (est.)", `${formatUsdc(quote.lockAmount)} ${USDC.symbol}`],
    ["Fee", `${formatUsdc(quote.fee)} ${USDC.symbol}`],
    ["Rate", `1 ${USDC.symbol} ≈ ${formatNgn(quote.rate)} NGN`],
    ["Rail", RAIL_LABEL["ngn-bank-sim"]],
  ];
  return (
    <aside className="grid content-start gap-6">
      <Card className="animate-rise p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Kicker>Summary</Kicker>
            <p className="mt-2 text-[13px] text-white/60">To {details.verifiedName || "recipient"}</p>
          </div>
          <SimulatedBadge />
        </div>
        <dl className="mt-4 grid gap-3">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-start justify-between gap-4 border-b border-white/[.06] pb-3 last:border-0 last:pb-0">
              <dt className="text-[12.5px] text-white/45">{k}</dt>
              <dd className="text-right text-[13px] text-white">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </aside>
  );
}