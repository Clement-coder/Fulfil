"use client";

import { useQuery } from "@tanstack/react-query";
import { lookupAccount, SAMPLE_ACCOUNTS, bankName } from "@/lib/rail/simulated-bank";
import { maskAccount } from "@/lib/format";
import { Icon } from "../icons";
import { SimulatedBadge } from "../ui/badges";
import { Spinner } from "../ui/primitives";

/** Simulated name enquiry for a bank + 10-digit account. Runs automatically once both are valid. */
export function useAccountLookup(bankCode: string, accountNumber: string) {
  const ready = !!bankCode && /^\d{10}$/.test(accountNumber);
  const query = useQuery({
    queryKey: ["simbank", "lookup", bankCode, accountNumber],
    queryFn: () => lookupAccount(bankCode, accountNumber),
    enabled: ready,
    staleTime: Infinity,
    retry: false,
  });
  return {
    ready,
    loading: ready && query.isFetching,
    accountName: ready ? (query.data?.accountName ?? null) : null,
    notFound: ready && query.isSuccess && query.data === null,
    error: ready && query.isError,
  };
}

/** Status row under the account fields: loading → verified name, or a clear failure. */
export function LookupStatus({ lookup, accountNumber }: { lookup: ReturnType<typeof useAccountLookup>; accountNumber: string }) {
  if (!lookup.ready) {
    return <p className="text-[12.5px] text-white/45">Pick a bank and enter the 10-digit account number. We’ll check the name for you.</p>;
  }
  return (
    <div aria-live="polite" className="rounded-[18px] bg-white/[.03] p-3.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]">
      {lookup.loading ? (
        <span className="flex items-center gap-2.5 text-[13px] text-white/65">
          <Spinner className="size-4 text-lime" /> Checking the account name…
        </span>
      ) : lookup.accountName ? (
        <span className="flex flex-wrap items-center gap-3">
          <span className="grid size-8 place-items-center rounded-[11px] bg-lime text-[#0b0b0b]">
            <Icon name="check" className="size-4" strokeWidth={2.4} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-medium text-white">{lookup.accountName}</span>
            <span className="block font-mono text-[12px] text-white/50">Account name confirmed · {maskAccount(accountNumber)}</span>
          </span>
          <SimulatedBadge />
        </span>
      ) : (
        <span className="flex items-center gap-2.5 text-[13px] text-[#ff8a70]">
          <Icon name="alert" className="size-4" />
          {lookup.error ? "The bank didn’t respond. Please try again." : "We couldn’t find this account. Check the bank and the number."}
        </span>
      )}
    </div>
  );
}

/** Clickable sample accounts from the simulated directory, so demos always have a valid account. */
export function SampleAccounts({ onPick, exclude = [] }: { onPick: (bankCode: string, accountNumber: string) => void; exclude?: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/40">Try a test account</span>
      {SAMPLE_ACCOUNTS.filter((a) => !exclude.includes(a.accountNumber))
        .slice(0, 4)
        .map((a) => (
          <button
            key={`${a.bankCode}:${a.accountNumber}`}
            type="button"
            onClick={() => onPick(a.bankCode, a.accountNumber)}
            className="rounded-full bg-white/[.05] px-2.5 py-1 font-mono text-[11px] text-white/70 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] transition hover:bg-lime/12 hover:text-lime"
          >
            {bankName(a.bankCode)} {a.accountNumber}
          </button>
        ))}
    </div>
  );
}
