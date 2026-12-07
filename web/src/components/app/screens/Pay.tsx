"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TUSD8 } from "@/lib/chain";
import { formatDateTime, formatDuration, formatNgn, formatTusd8, maskAccount } from "@/lib/format";
import { getQuote } from "@/lib/fulfil/quote";
import { useFulfil, useFulfilAction, useNow, useSimulatedBank, useWalletBalances } from "@/lib/fulfil/react";
import { CURRENCIES, ENABLED_CURRENCIES, RAIL_LABEL, RAILS, type Quote } from "@/lib/fulfil/types";
import { bankName, SIM_BANKS } from "@/lib/rail/simulated-bank";
import { DEMO_DEADLINE_MINUTES, isDemoMode, ngnAmountSchema } from "@/lib/validation/common";
import { lockAmountSchema, payDetailsSchema, reviewSchema, type PayDetails, type PayDetailsInput } from "@/lib/validation/pay";
import type { Hex } from "viem";
import { Icon } from "../../icons";
import { SimulatedBadge } from "../../ui/badges";
import { AmountInput } from "../../ui/AmountInput";
import { Banner, Button, Card, Checkbox, Field, Input, Kicker, PageHeader, Segmented, Select, Spinner } from "../../ui/primitives";
import { StepIndicator } from "../../ui/StepIndicator";
import { TxLink } from "../../ui/TxLink";
import { cx } from "../../ui/cx";
import { LookupStatus, SampleAccounts, useAccountLookup } from "../BankLookup";

const STEPS = ["Details", "Check", "Pay"];

export default function PayScreen() {
  const demo = isDemoMode();
  const [step, setStep] = useState(0);
  const [details, setDetails] = useState<PayDetails | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const client = useFulfil();

  const form = useForm<PayDetailsInput, unknown, PayDetails>({
    resolver: zodResolver(payDetailsSchema(demo)),
    mode: "onChange",
    defaultValues: {
      currency: "NGN",
      rail: "ngn-bank-sim",
      bankCode: "",
      accountNumber: "",
      verifiedName: "",
      amount: "",
      deadlineMinutes: 60,
    },
  });

  const toReview = form.handleSubmit((d) => {
    setDetails(d);
    setQuote(getQuote(d.amount, client.now()));
    setStep(1);
  });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        n="02"
        kicker="Send money"
        title="Send a payment"
        lede="Send naira to any Nigerian bank account. Your tUSD8 stays locked until we have proof the money arrived."
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="animate-rise p-5 sm:p-7">
          <div className="mb-8">
            <StepIndicator steps={STEPS} current={step} />
          </div>
          {step === 0 && <DetailsStep form={form} demo={demo} onContinue={toReview} />}
          {step === 1 && details && quote && (
            <ReviewStep
              details={details}
              quote={quote}
              onRefresh={() => setQuote(getQuote(details.amount, client.now()))}
              onBack={() => setStep(0)}
              onContinue={() => setStep(2)}
            />
          )}
          {step === 2 && details && quote && <LockStep details={details} quote={quote} onBack={() => setStep(1)} />}
        </Card>
        <Summary form={form} quote={step > 0 ? quote : null} />
      </div>
    </div>
  );
}

/* ================================================================
   Step 1: details
   ================================================================ */

function DetailsStep({ form, demo, onContinue }: { form: UseFormReturn<PayDetailsInput, unknown, PayDetails>; demo: boolean; onContinue: () => void }) {
  const { register, setValue, control, formState } = form;
  const { errors, isValid } = formState;
  const [bankCode, accountNumber, deadline] = useWatch({ control, name: ["bankCode", "accountNumber", "deadlineMinutes"] });
  const lookup = useAccountLookup(bankCode, accountNumber);
  const presets = [...(demo ? [DEMO_DEADLINE_MINUTES] : []), 15, 60, 360, 1440, 4320];
  const [custom, setCustom] = useState(false);

  // keep the verified name in the form so Continue stays disabled until the lookup succeeds
  useEffect(() => {
    setValue("verifiedName", lookup.accountName ?? "", { shouldValidate: true });
  }, [lookup.accountName, setValue]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onContinue();
      }}
      noValidate
      className="flex flex-col gap-7"
    >
      <Field label="Currency" htmlFor="currency" hint="Nigerian naira for now. More currencies are coming.">
        <Segmented
          label="Currency"
          value="NGN"
          onChange={(v) => setValue("currency", v as "NGN", { shouldValidate: true })}
          options={CURRENCIES.map((c) => ({
            value: c,
            disabled: !ENABLED_CURRENCIES.includes(c),
            label: ENABLED_CURRENCIES.includes(c) ? c : (
              <span className="flex items-center gap-1.5">
                {c} <span className="font-mono text-[9px] uppercase tracking-[0.1em] opacity-80">Soon</span>
              </span>
            ),
          }))}
        />
      </Field>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="How they get paid" htmlFor="rail" error={errors.rail?.message} aside={<SimulatedBadge />}>
          <Select id="rail" {...register("rail")}>
            {RAILS.map((r) => (
              <option key={r} value={r}>
                {RAIL_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Bank" htmlFor="bankCode" error={errors.bankCode?.message}>
          <Select id="bankCode" aria-invalid={!!errors.bankCode} {...register("bankCode")}>
            <option value="">Choose a bank</option>
            {SIM_BANKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name} (simulated)
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="flex flex-col gap-3">
        <Field label="Account number" htmlFor="accountNumber" error={errors.accountNumber?.message}>
          <Input
            id="accountNumber"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            placeholder="10-digit account number"
            className="font-mono tracking-[0.12em]"
            aria-invalid={!!errors.accountNumber}
            aria-describedby={errors.accountNumber ? "accountNumber-error" : undefined}
            {...register("accountNumber", {
              onChange: (e) => (e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10)),
            })}
          />
        </Field>
        <LookupStatus lookup={lookup} accountNumber={accountNumber} />
        <SampleAccounts
          exclude={["2098765431"]}
          onPick={(b, acct) => {
            setValue("bankCode", b, { shouldValidate: true });
            setValue("accountNumber", acct, { shouldValidate: true });
          }}
        />
      </div>

      <Field label="How much should they get?" htmlFor="amount" error={errors.amount?.message} hint="Between ₦100 and ₦5,000,000.">
        <AmountInput
          id="amount"
          currency="NGN"
          placeholder="0.00"
          aria-invalid={!!errors.amount}
          aria-describedby={errors.amount ? "amount-error" : "amount-hint"}
          {...register("amount")}
        />
      </Field>

      <Field
        label="Deadline"
        htmlFor="deadlineMinutes"
        error={errors.deadlineMinutes?.message}
        hint="If the money hasn’t arrived by then, you can get a full refund."
      >
        <div className="flex flex-col gap-3">
          <Segmented
            label="Deadline"
            value={custom ? "custom" : String(deadline)}
            onChange={(v) => {
              if (v === "custom") return setCustom(true);
              setCustom(false);
              setValue("deadlineMinutes", Number(v), { shouldValidate: true });
            }}
            options={[
              ...presets.map((m) => ({
                value: String(m),
                label: m === DEMO_DEADLINE_MINUTES ? "3 min · demo" : formatDuration(m),
              })),
              { value: "custom", label: "Custom" },
            ]}
          />
          {custom && (
            <div className="flex items-center gap-3">
              <Input
                id="deadlineMinutes"
                type="number"
                min={demo ? DEMO_DEADLINE_MINUTES : 15}
                max={4320}
                className="max-w-[180px]"
                aria-invalid={!!errors.deadlineMinutes}
                {...register("deadlineMinutes", { valueAsNumber: true })}
              />
              <span className="text-[13px] text-white/50">minutes from now</span>
            </div>
          )}
        </div>
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-6">
        <p className="text-[12.5px] text-white/45">{isValid ? "All set. Next, check the price." : "Fill in the details and wait for the account name to continue."}</p>
        <Button type="submit" icon="arrowRight" disabled={!isValid || lookup.loading}>
          Continue
        </Button>
      </div>
    </form>
  );
}

/* ================================================================
   Step 2: review
   ================================================================ */

function ReviewStep({
  details,
  quote,
  onRefresh,
  onBack,
  onContinue,
}: {
  details: PayDetails;
  quote: Quote;
  onRefresh: () => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const now = useNow(250);
  const [confirmed, setConfirmed] = useState(false);
  const { spendable, isLoading } = useWalletBalances();
  const secondsLeft = Math.max(0, Math.ceil((quote.expiresAt - now) / 1000));
  const expired = secondsLeft === 0;

  const review = reviewSchema(now).safeParse({ quoteExpiresAt: quote.expiresAt, confirmBeneficiary: confirmed });
  const lock = spendable === undefined ? null : lockAmountSchema(spendable).safeParse(quote.lockAmount);
  const canContinue = review.success && !!lock?.success;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Kicker>Price estimate</Kicker>
        <span
          aria-live="polite"
          className={cx(
            "inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em]",
            expired ? "bg-orange/14 text-[#ff9a6b]" : secondsLeft <= 10 ? "bg-yellow/12 text-yellow" : "bg-lime/10 text-lime",
          )}
        >
          <Icon name="clock" className="size-3.5" />
          {expired ? "Price expired" : `Price held for ${secondsLeft}s`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[22px] bg-white/[.07] sm:grid-cols-2">
        <QuoteCell label="They receive" value={formatNgn(quote.localAmount)} big />
        <QuoteCell label="You pay" value={`${formatTusd8(quote.lockAmount)} ${TUSD8.symbol}`} big accent />
        <QuoteCell label="Exchange rate" value={`${formatNgn(quote.rate)} per tUSD8`} />
        <QuoteCell label="Fee" value={`${formatTusd8(quote.fee)} tUSD8`} />
        <QuoteCell label="Operator gets after delivery" value={`${formatTusd8(quote.operatorPayout)} tUSD8`} />
        <QuoteCell label="Deadline" value={formatDuration(details.deadlineMinutes)} />
      </div>

      {expired && (
        <Banner
          tone="warn"
          icon="clock"
          title="This price has expired"
          action={
            <Button size="sm" icon="refresh" onClick={onRefresh}>
              Get a new price
            </Button>
          }
        >
          Prices are held for 60 seconds. Get a new one to continue.
        </Banner>
      )}

      <div className="rounded-[22px] bg-white/[.03] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/45">Recipient</span>
          <SimulatedBadge />
        </div>
        <p className="text-[16px] font-medium text-white">{details.verifiedName}</p>
        <p className="mt-1 text-[13px] text-white/55">
          {bankName(details.bankCode)} · <span className="font-mono">{maskAccount(details.accountNumber)}</span> · {RAIL_LABEL[details.rail]}
        </p>
        <Checkbox
          id="confirmBeneficiary"
          className="-mx-3.5 -mb-3.5 mt-3"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          label="Yes, these recipient details are correct"
          description="Money sent to the wrong account can’t be taken back."
        />
      </div>

      {lock && !lock.success && (
        <Banner tone="danger" icon="coin" title="Not enough tUSD8">
          {lock.error.issues[0]?.message}. Add test tUSD8 to your wallet, or send a smaller amount.
        </Banner>
      )}
      {spendable === undefined && !isLoading && (
        <Banner tone="warn" title="We couldn’t load your tUSD8 balance">
          You can pay once your balance has loaded.
        </Banner>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-6">
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button icon="arrowRight" disabled={!canContinue} onClick={onContinue}>
          Continue to payment
        </Button>
      </div>
    </div>
  );
}

function QuoteCell({ label, value, big, accent }: { label: string; value: string; big?: boolean; accent?: boolean }) {
  return (
    <div className="bg-[#0c0d0b] p-4">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">{label}</p>
      <p className={cx("mt-2 tracking-[-0.02em]", big ? "font-display text-[22px]" : "text-[14px]", accent ? "text-lime" : "text-white")}>{value}</p>
    </div>
  );
}

/* ================================================================
   Step 3: lock funds
   ================================================================ */

function LockStep({ details, quote, onBack }: { details: PayDetails; quote: Quote; onBack: () => void }) {
  const client = useFulfil();
  const bank = useSimulatedBank();
  const router = useRouter();
  const approve = useFulfilAction((amount: bigint) => client.approveTusd8(amount), { success: "tUSD8 approved" });
  const create = useFulfilAction(
    async () => {
      // raw details stay in the simulated bank; only the hashes go on the intent
      const { beneficiaryHash, verifiedNameHash } = bank.registerBeneficiary({
        bankCode: details.bankCode,
        accountNumber: details.accountNumber,
        accountName: details.verifiedName,
      });
      return client.createIntent({
        amount: quote.lockAmount,
        localAmount: quote.localAmount,
        currency: details.currency,
        rail: details.rail,
        rate: quote.rate,
        fee: quote.fee,
        beneficiaryHash,
        verifiedNameHash,
        deadline: client.now() + details.deadlineMinutes * 60_000,
      });
    },
    { success: "Payment sent", successDetail: "Your money is locked until the payout is proven." },
  );

  const approved = approve.isSuccess;
  const created = create.data;

  useEffect(() => {
    if (created) router.push(`/app/intents/${created.id}`);
  }, [created, router]);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-[14px] font-light leading-[1.7] text-white/60">
        Two quick steps: approve the tUSD8, then send the payment. Your money stays locked until the payout is proven.
      </p>
      <ol className="grid gap-3">
        <TxStep
          n={1}
          title="Approve tUSD8"
          body={`Let Fulfil use ${formatTusd8(quote.lockAmount)} tUSD8 from your wallet.`}
          status={approve.isPending ? "pending" : approved ? "success" : approve.isError ? "error" : "idle"}
          error={approve.errorInfo}
          txHash={approve.data?.txHash}
          action={
            <Button icon="check" loading={approve.isPending} disabled={approved} onClick={() => approve.run(quote.lockAmount)}>
              {approve.isError ? "Try again" : "Approve tUSD8"}
            </Button>
          }
        />
        <TxStep
          n={2}
          title="Send payment"
          body={`Lock the money with a ${formatDuration(details.deadlineMinutes)} deadline.`}
          status={create.isPending ? "pending" : created ? "success" : create.isError ? "error" : approved ? "idle" : "waiting"}
          error={create.errorInfo}
          txHash={created?.txHash}
          action={
            <Button icon="lock" loading={create.isPending} disabled={!approved || !!created} onClick={() => create.run()}>
              {create.isError ? "Try again" : "Send payment"}
            </Button>
          }
        />
      </ol>
      {created && (
        <Banner tone="success" title="Payment sent. Opening it…">
          <span className="inline-flex items-center gap-2">
            <Spinner className="size-3.5" /> Taking you to the payment page.
          </span>
        </Banner>
      )}
      <div className="flex justify-between border-t border-white/[.07] pt-6">
        <Button variant="secondary" onClick={onBack} disabled={approve.isPending || create.isPending || !!created}>
          Back
        </Button>
      </div>
    </div>
  );
}

type TxStatus = "waiting" | "idle" | "pending" | "success" | "error";

function TxStep({
  n,
  title,
  body,
  status,
  error,
  txHash,
  action,
}: {
  n: number;
  title: string;
  body: string;
  status: TxStatus;
  error: { title: string; detail: string } | null;
  txHash?: Hex;
  action: React.ReactNode;
}) {
  const tile = {
    waiting: "bg-white/[.05] text-white/40",
    idle: "bg-white/[.07] text-white",
    pending: "bg-yellow/15 text-yellow",
    success: "bg-lime text-[#0b0b0b]",
    error: "bg-red/15 text-[#ff8a70]",
  }[status];
  return (
    <li
      className={cx(
        "flex flex-wrap items-center gap-4 rounded-[22px] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)] transition-opacity",
        status === "waiting" && "opacity-55",
        status === "success" && "shadow-[inset_0_0_0_1px_rgba(207,255,138,.25)]",
      )}
    >
      <span className={cx("grid size-11 shrink-0 place-items-center rounded-[14px] font-mono text-[13px]", tile)}>
        {status === "pending" ? <Spinner /> : status === "success" ? <Icon name="check" className="size-5" strokeWidth={2.4} /> : status === "error" ? <Icon name="alert" className="size-5" /> : `0${n}`}
      </span>
      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="text-[14.5px] font-medium text-white">{title}</p>
        <p className="mt-0.5 text-[12.5px] text-white/50">
          {status === "pending" ? "Waiting for confirmation…" : status === "error" && error ? `${error.title}: ${error.detail}` : body}
        </p>
        {txHash && (
          <div className="mt-1.5">
            <TxLink hash={txHash} mock />
          </div>
        )}
      </div>
      {status !== "success" && action}
    </li>
  );
}

/* ================================================================
   Summary sidebar
   ================================================================ */

function Summary({ form, quote }: { form: UseFormReturn<PayDetailsInput, unknown, PayDetails>; quote: Quote | null }) {
  const [amount, bankCode, accountNumber, verifiedName, deadline] = useWatch({
    control: form.control,
    name: ["amount", "bankCode", "accountNumber", "verifiedName", "deadlineMinutes"],
  });
  const now = useNow(10_000);
  const minutes = Number(deadline);
  const kobo = ngnAmountSchema.safeParse(amount);
  const rows: [string, React.ReactNode][] = [
    ["They receive", kobo.success ? formatNgn(kobo.data) : amount ? <span className="text-white/45">Check the amount</span> : "—"],
    ["Recipient", verifiedName || "—"],
    ["Account", accountNumber?.length === 10 ? `${bankName(bankCode)} ${maskAccount(accountNumber)}` : "—"],
    ["Deadline", Number.isFinite(minutes) && minutes > 0 ? `${formatDuration(minutes)} · ~${formatDateTime(now + minutes * 60_000)}` : "—"],
    ["You pay", quote ? `${formatTusd8(quote.lockAmount)} tUSD8` : "After the price check"],
  ];
  return (
    <aside className="flex flex-col gap-4 xl:sticky xl:top-[100px]">
      <Card className="animate-rise p-5 [animation-delay:80ms]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Kicker>Summary</Kicker>
          <SimulatedBadge />
        </div>
        <dl className="grid gap-3">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-start justify-between gap-4 border-b border-white/[.06] pb-3 last:border-0 last:pb-0">
              <dt className="text-[12.5px] text-white/45">{k}</dt>
              <dd className="text-right text-[13px] text-white">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card className="animate-rise p-5 [animation-delay:140ms]">
        <Kicker>What happens next</Kicker>
        <ol className="mt-4 grid gap-3">
          {[
            ["lock", "Your tUSD8 is locked safely"],
            ["userCheck", "An operator takes the job"],
            ["bank", "They pay the recipient (simulated)"],
            ["receiptCheck", "We check the proof of payment"],
            ["unlock", "The operator gets paid"],
          ].map(([icon, label], i) => (
            <li key={label} className="flex items-center gap-3 text-[13px] text-white/70">
              <span className="grid size-8 place-items-center rounded-[11px] bg-lime/10 text-lime shadow-[inset_0_0_0_1px_rgba(207,255,138,.2)]">
                <Icon name={icon as "lock"} className="size-4" />
              </span>
              <span className="font-mono text-[10.5px] text-white/35">0{i + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      </Card>
    </aside>
  );
}
