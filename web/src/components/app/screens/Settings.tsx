"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAccount } from "wagmi";
import type { Address } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { formatDateTime, formatTusd8, maskAccount, shortHex } from "@/lib/format";
import { mandateUsage, remainingDailyCap } from "@/lib/fulfil/mandate";
import { useFulfil, useFulfilAction, useIntents, useMandates, useNow } from "@/lib/fulfil/react";
import { RAIL_LABEL, RAILS, type Mandate } from "@/lib/fulfil/types";
import { useApprovedRecipients, useRole, type ApprovedRecipient } from "@/lib/local-store";
import { bankName, beneficiaryHashOf, newSalt, SIM_BANKS } from "@/lib/rail/simulated-bank";
import { mandateSchema, type MandateForm, type MandateFormInput } from "@/lib/validation/mandate";
import { recipientSchema, type RecipientInput } from "@/lib/validation/misc";
import { Icon } from "../../icons";
import { Pill, SimulatedBadge } from "../../ui/badges";
import { AmountInput } from "../../ui/AmountInput";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { EmptyState } from "../../ui/EmptyState";
import { Button, Card, CardHeader, Checkbox, Field, Input, PageHeader, Segmented, Select } from "../../ui/primitives";
import { useToast } from "../../ui/Toaster";
import { LookupStatus, SampleAccounts, useAccountLookup } from "../BankLookup";

const toLocalInput = (ms: number) => {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};
import { MandateRowsSkeleton } from "../skeletons";


export default function SettingsScreen() {
  const { address } = useAccount();
  if (!address) return null;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader n="06" kicker="Settings" title="Settings" lede="Choose how you use Fulfil, set limits for the AI, and keep a list of people you trust." />
      <RoleCard address={address} />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <MandateFormCard owner={address} />
        <MandateList owner={address} />
      </div>
      <RecipientsCard owner={address} />
    </div>
  );
}

/* ---------- role ---------- */

function RoleCard({ address }: { address: Address }) {
  const [role, setRole] = useRole(address);
  const toast = useToast();
  return (
    <Card className="flex animate-rise flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
      <div>
        <CardHeader kicker="Role" title="How you use Fulfil" />
        <p className="mt-2 max-w-[480px] text-[13.5px] text-white/55">
          This only changes what you see first. You can still send money and deliver payouts either way.
        </p>
      </div>
      <Segmented
        label="Role"
        value={role}
        onChange={(r) => {
          setRole(r);
          toast({ kind: "success", title: r === "payer" ? "You’re set up to send money" : "You’re set up as an operator" });
        }}
        options={[
          { value: "payer", label: "Send money" },
          { value: "operator", label: "Be an operator" },
        ]}
      />
    </Card>
  );
}

/* ---------- mandates ---------- */

function MandateFormCard({ owner }: { owner: Address }) {
  const client = useFulfil();
  const now = useNow(10_000);
  const form = useForm<MandateFormInput, unknown, MandateForm>({
    resolver: zodResolver(mandateSchema(owner, now)),
    mode: "onChange",
    defaultValues: {
      agent: "",
      perPaymentCap: "500",
      dailyCap: "2000",
      allowedRails: ["ngn-bank-sim"],
      expiresAt: toLocalInput(now + 7 * 86_400_000),
      manualConfirmAbove: "",
    },
  });
  const { register, formState, setValue, reset } = form;
  const e = formState.errors;
  const save = useFulfilAction((m: MandateForm) => client.setMandate(m), {
    success: "Limits saved",
    successDetail: "The AI can now pay invoices within these limits.",
  });

  return (
    <Card className="animate-rise p-5 sm:p-6 [animation-delay:60ms]">
      <CardHeader kicker="AI assistant" title="Set AI spending limits" action={<Pill tone="lime">Always enforced</Pill>} className="mb-5" />
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit(async (m) => {
          if (await save.run(m)) reset({ ...form.getValues(), agent: "" });
        })}
      >
        <Field
          label="AI assistant’s wallet address"
          htmlFor="agent"
          error={e.agent?.message}
          aside={
            <button
              type="button"
              className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-lime hover:underline"
              onClick={() => setValue("agent", privateKeyToAccount(generatePrivateKey()).address, { shouldValidate: true })}
            >
              Use a test address
            </button>
          }
        >
          <Input id="agent" placeholder="0x…" className="font-mono" aria-invalid={!!e.agent} {...register("agent")} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Most per payment" htmlFor="perPaymentCap" error={e.perPaymentCap?.message}>
            <AmountInput id="perPaymentCap" currency="tUSD8" aria-invalid={!!e.perPaymentCap} {...register("perPaymentCap", { deps: ["dailyCap"] })} />
          </Field>
          <Field label="Most per day" htmlFor="dailyCap" error={e.dailyCap?.message}>
            <AmountInput id="dailyCap" currency="tUSD8" aria-invalid={!!e.dailyCap} {...register("dailyCap")} />
          </Field>
        </div>
        <Field label="Allowed payout methods" htmlFor="rail-ngn-bank-sim" error={e.allowedRails?.message}>
          <div className="rounded-[18px] bg-white/[.02] shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]">
            {RAILS.map((r) => (
              <Checkbox key={r} id={`rail-${r}`} value={r} label={RAIL_LABEL[r]} {...register("allowedRails")} />
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Ends on" htmlFor="expiresAt" error={e.expiresAt?.message} hint="Up to 90 days from now.">
            <Input id="expiresAt" type="datetime-local" className="[color-scheme:dark]" aria-invalid={!!e.expiresAt} {...register("expiresAt")} />
          </Field>
          <Field label="Ask me first above" htmlFor="manualConfirmAbove" error={e.manualConfirmAbove?.message} hint="Optional. Bigger payments wait for your OK.">
            <AmountInput id="manualConfirmAbove" currency="tUSD8" placeholder="None" aria-invalid={!!e.manualConfirmAbove} {...register("manualConfirmAbove")} />
          </Field>
        </div>
        {save.errorInfo && (
          <p role="alert" className="text-[12.5px] text-[#ff8a70]">
            {save.errorInfo.title}: {save.errorInfo.detail}
          </p>
        )}
        <Button type="submit" icon="shieldCheck" loading={save.isPending} disabled={!formState.isValid}>
          Save limits
        </Button>
      </form>
    </Card>
  );
}

function MandateList({ owner }: { owner: Address }) {
  const mandates = useMandates(owner);
  return (
    <Card className="animate-rise p-5 sm:p-6 [animation-delay:100ms]">
      <CardHeader kicker="AI assistant" title="Your AI limits" className="mb-4" />
      {mandates.isLoading ? (
        <MandateRowsSkeleton />
      ) : !mandates.data?.length ? (
        <EmptyState icon="chipSpark" title="No limits set yet">
          Set limits to let the AI pay invoices for you. It can never go over them.
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {mandates.data.map((m) => (
            <MandateRow key={m.agent} mandate={m} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function MandateRow({ mandate }: { mandate: Mandate }) {
  const client = useFulfil();
  const now = useNow(10_000);
  const intents = useIntents({ payer: mandate.owner });
  const [confirm, setConfirm] = useState(false);
  const revoke = useFulfilAction(() => client.revokeMandate(mandate.agent), { success: "Limits turned off", successDetail: "The AI can no longer send payments for you." });
  const expired = now >= mandate.expiresAt;
  const status = mandate.revoked ? "Turned off" : expired ? "Ended" : "On";
  const usage = mandateUsage(intents.data ?? [], mandate.owner, mandate.agent, now);

  return (
    <li className="rounded-[20px] bg-white/[.025] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-[13px] bg-lime/10 text-lime">
            <Icon name="chipSpark" className="size-5" />
          </span>
          <span>
            <span className="block font-mono text-[13px] text-white">{shortHex(mandate.agent, 8, 6)}</span>
            <span className="block text-[11.5px] text-white/45">Until {formatDateTime(mandate.expiresAt)}</span>
          </span>
        </span>
        <span className="flex items-center gap-2">
          <Pill tone={status === "On" ? "lime" : status === "Turned off" ? "danger" : "warn"}>{status}</Pill>
          {!mandate.revoked && (
            <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
              Turn off
            </Button>
          )}
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-[12.5px] sm:grid-cols-4">
        {[
          ["Per payment", `${formatTusd8(mandate.perPaymentCap, { maxDecimals: 2 })}`],
          ["Per day", `${formatTusd8(mandate.dailyCap, { maxDecimals: 2 })}`],
          ["Left today", `${formatTusd8(remainingDailyCap(mandate, usage), { maxDecimals: 2 })}`],
          ["Ask me above", mandate.manualConfirmAbove === null ? "—" : formatTusd8(mandate.manualConfirmAbove, { maxDecimals: 2 })],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[14px] bg-black/30 p-2.5">
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/40">{k}</dt>
            <dd className="mt-1 text-white">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11.5px] text-white/45">Payout methods: {mandate.allowedRails.map((r) => RAIL_LABEL[r]).join(", ")}</p>
      <ConfirmDialog
        open={confirm}
        tone="danger"
        icon="close"
        title="Turn off these limits?"
        confirmLabel="Turn off"
        loading={revoke.isPending}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          await revoke.run();
          setConfirm(false);
        }}
      >
        The AI assistant ({shortHex(mandate.agent)}) won’t be able to send payments for you anymore. Payments it already sent aren’t affected.
      </ConfirmDialog>
    </li>
  );
}

/* ---------- approved recipients ---------- */

function RecipientsCard({ owner }: { owner: Address }) {
  const { recipients, add, remove } = useApprovedRecipients(owner);
  const client = useFulfil();
  const toast = useToast();
  const [removing, setRemoving] = useState<ApprovedRecipient | null>(null);
  const form = useForm<RecipientInput>({
    resolver: zodResolver(recipientSchema),
    mode: "onChange",
    defaultValues: { label: "", bankCode: "", accountNumber: "", verifiedName: "" },
  });
  const { register, setValue, control, formState, reset } = form;
  const [bankCode, accountNumber] = useWatch({ control, name: ["bankCode", "accountNumber"] });
  const lookup = useAccountLookup(bankCode, accountNumber);

  useEffect(() => {
    setValue("verifiedName", lookup.accountName ?? "", { shouldValidate: true });
  }, [lookup.accountName, setValue]);

  const onAdd = form.handleSubmit((r) => {
    const salt = newSalt();
    const beneficiaryHash = beneficiaryHashOf(salt, r.bankCode, r.accountNumber);
    if (recipients.some((x) => beneficiaryHashOf(x.salt, r.bankCode, r.accountNumber) === x.beneficiaryHash)) {
      toast({ kind: "info", title: "Already on your list", detail: `${maskAccount(r.accountNumber)} is already trusted.` });
      return;
    }
    // stored locally: label, masked account and the salted hash. Never the account number.
    add({
      id: beneficiaryHash,
      label: r.label,
      bankName: bankName(r.bankCode),
      mask: maskAccount(r.accountNumber),
      salt,
      beneficiaryHash,
      createdAt: client.now(),
    });
    toast({ kind: "success", title: "Added to trusted people", detail: `${r.label} · ${maskAccount(r.accountNumber)}` });
    reset();
  });

  return (
    <Card className="animate-rise p-5 sm:p-6 [animation-delay:140ms]">
      <CardHeader kicker="Trust" title="Trusted people" action={<SimulatedBadge />} className="mb-2" />
      <p className="mb-6 max-w-[620px] text-[13.5px] text-white/55">
        The AI can pay these people without asking you first. We only keep a name you choose and the last 4 digits of their account.
      </p>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <form noValidate onSubmit={onAdd} className="flex flex-col gap-4">
          <Field label="Name" htmlFor="r-label" error={formState.errors.label?.message}>
            <Input id="r-label" placeholder="e.g. Design studio" aria-invalid={!!formState.errors.label} {...register("label")} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Bank" htmlFor="r-bank" error={formState.errors.bankCode?.message}>
              <Select id="r-bank" {...register("bankCode")}>
                <option value="">Choose a bank</option>
                {SIM_BANKS.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name} (simulated)
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Account number" htmlFor="r-account" error={formState.errors.accountNumber?.message}>
              <Input id="r-account" inputMode="numeric" maxLength={10} className="font-mono tracking-[0.12em]" aria-invalid={!!formState.errors.accountNumber} {...register("accountNumber")} />
            </Field>
          </div>
          <LookupStatus lookup={lookup} accountNumber={accountNumber} />
          <SampleAccounts
            exclude={["2098765431"]}
            onPick={(b, a) => {
              setValue("bankCode", b, { shouldValidate: true });
              setValue("accountNumber", a, { shouldValidate: true });
            }}
          />
          <Button type="submit" icon="plus" disabled={!formState.isValid || lookup.loading}>
            Add to trusted
          </Button>
        </form>

        {recipients.length === 0 ? (
          <EmptyState icon="userCheck" title="No trusted people yet">
            Add the people and businesses you pay often.
          </EmptyState>
        ) : (
          <ul className="grid gap-2">
            {recipients.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-[18px] bg-white/[.025] p-3.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]">
                <span className="grid size-10 place-items-center rounded-[13px] bg-lime/10 text-lime">
                  <Icon name="userCheck" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] text-white">{r.label}</span>
                  <span className="block text-[12px] text-white/50">
                    {r.bankName} <span className="font-mono">{r.mask}</span>
                  </span>
                </span>
                <Button size="sm" variant="ghost" icon="trash" aria-label={`Remove ${r.label}`} onClick={() => setRemoving(r)}>
                  <span className="sr-only sm:not-sr-only">Remove</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        tone="danger"
        icon="trash"
        title="Remove from trusted people?"
        confirmLabel="Remove"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing.id);
          setRemoving(null);
        }}
      >
        The AI will ask you first the next time it pays {removing?.label} ({removing?.mask}).
      </ConfirmDialog>
    </Card>
  );
}
