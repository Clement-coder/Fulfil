"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, useBalance, useReadContract } from "wagmi";
import type { Address, Hex } from "viem";
import { aevum, ERC20_BALANCE_ABI, FULFIL_MODE, USDC } from "../chain";
import { useToast } from "@/components/ui/Toaster";
import type { FulfilClient, IntentFilter } from "./client";
import { describeError } from "./errors";
import { MockFulfilClient } from "./mock-client";
import { ChainFulfilClient } from "./chain-client";
import { ACTIVE_STATES } from "./types";
import type { SimulatedBank } from "../rail/simulated-bank";

/**
 * React bindings for the Fulfil client. Screens use `useFulfil()` (the FulfilClient
 * interface); only the clearly labelled demo tools reach for the mock extras.
 */
const FulfilContext = createContext<{ client: FulfilClient; mock: MockFulfilClient | null } | null>(null);

export function FulfilProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount();
  const qc = useQueryClient();

  const mock = useMemo(() => new MockFulfilClient(address ?? null), [address]);
  const chainClient = useMemo(() => new ChainFulfilClient(address ?? null), [address]);
  const client = FULFIL_MODE === "chain" ? chainClient : mock;

  // another tab changed the mock chain or the simulated bank: refetch
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith("fulfil.")) void qc.invalidateQueries({ queryKey: ["fulfil"] });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [qc]);

  return <FulfilContext.Provider value={{ client, mock }}>{children}</FulfilContext.Provider>;
}

function useFulfilCtx() {
  const ctx = useContext(FulfilContext);
  if (!ctx) throw new Error("useFulfil must be used inside <FulfilProvider>");
  return ctx;
}

export const useFulfil = (): FulfilClient => useFulfilCtx().client;
/** Mock-only helpers for the Demo tools drawer. */
export const useMockTools = (): MockFulfilClient => {
  const { mock } = useFulfilCtx();
  if (!mock) throw new Error("Mock tools are only available in mock mode.");
  return mock;
};
/** The simulated bank rail (raw beneficiary details and payouts live only here). */
export const useSimulatedBank = (): SimulatedBank => {
  const { mock } = useFulfilCtx();
  if (!mock) throw new Error("Simulated bank is only available in mock mode.");
  return mock.bank;
};

/* ---------- queries ---------- */

const REFRESH_MS = 5_000;

export function useIntents(filter: IntentFilter, { enabled = true }: { enabled?: boolean } = {}) {
  const client = useFulfil();
  return useQuery({
    queryKey: ["fulfil", "intents", filter],
    queryFn: () => client.listIntents(filter),
    enabled,
    refetchInterval: REFRESH_MS,
  });
}

export function useIntent(id: Hex | null) {
  const client = useFulfil();
  return useQuery({
    queryKey: ["fulfil", "intent", id],
    queryFn: () => client.getIntent(id!),
    enabled: id !== null,
    refetchInterval: REFRESH_MS,
  });
}

export function useOperator(address: Address | undefined) {
  const client = useFulfil();
  return useQuery({
    queryKey: ["fulfil", "operator", address],
    queryFn: () => client.getOperator(address!),
    enabled: !!address,
    refetchInterval: REFRESH_MS,
  });
}

export function useMandates(owner: Address | undefined) {
  const client = useFulfil();
  return useQuery({
    queryKey: ["fulfil", "mandates", owner],
    queryFn: () => client.listMandates(owner!),
    enabled: !!owner,
  });
}

export function usePayout(intentId: Hex | null) {
  const bank = useSimulatedBank();
  return useQuery({
    queryKey: ["fulfil", "payout", intentId],
    queryFn: () => bank.getPayout(intentId!),
    enabled: intentId !== null,
    refetchInterval: REFRESH_MS,
  });
}

export function useAttestation(intentId: Hex | null) {
  const bank = useSimulatedBank();
  return useQuery({
    queryKey: ["fulfil", "attestation", intentId],
    queryFn: () => bank.getAttestation(intentId!),
    enabled: intentId !== null,
  });
}

export function useBeneficiary(hash: Hex | null | undefined) {
  const bank = useSimulatedBank();
  return useQuery({
    queryKey: ["fulfil", "beneficiary", hash],
    queryFn: () => bank.describeBeneficiary(hash!),
    enabled: !!hash,
    staleTime: Infinity,
  });
}

/** Protocol time, ticking every `intervalMs` (includes the mock's demo fast-forward). */
export function useNow(intervalMs = 1_000): number {
  const client = useFulfil();
  const [now, setNow] = useState(() => client.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(client.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [client, intervalMs]);
  return now;
}

/* ---------- actions ---------- */

interface ActionOptions<R> {
  success?: string | ((result: R) => string);
  successDetail?: string | ((result: R) => string);
  /** Don't toast errors (the caller shows them in place only). */
  quietErrors?: boolean;
}

/**
 * Wraps a client call with idle/pending/success/error state, error toasts with the
 * exact revert-style reason, and a refetch of everything Fulfil afterwards.
 */
export function useFulfilAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>, options: ActionOptions<R> = {}) {
  const qc = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (args: A) => fn(...args),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ["fulfil"] });
      const pick = (v: string | ((r: R) => string) | undefined) => (typeof v === "function" ? v(result) : v);
      const title = pick(options.success);
      if (title) toast({ kind: "success", title, detail: pick(options.successDetail) });
    },
    onError: (error) => {
      void qc.invalidateQueries({ queryKey: ["fulfil"] });
      if (!options.quietErrors) {
        const { title, detail, code } = describeError(error);
        toast({ kind: "error", title, detail: code ? `${detail} (${code})` : detail });
      }
    },
  });
  return {
    ...mutation,
    /** Resolves to the result, or undefined if it failed (the error is on `.error`). */
    run: (...args: A) => mutation.mutateAsync(args).catch(() => undefined),
    errorInfo: mutation.error ? describeError(mutation.error) : null,
  };
}

/* ---------- wallet balances ---------- */

/**
 * Real USDC and tQDAY balances from Aevum, plus what the mock currently holds:
 * mock flows never move real tokens, so USDC locked in active mock intents and
 * staked as mock bond is subtracted to get what the wallet can still commit.
 */
export function useWalletBalances() {
  const { address } = useAccount();
  const usdc = useReadContract({
    address: USDC.address,
    abi: ERC20_BALANCE_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: aevum.id,
    query: { enabled: !!address, refetchInterval: 15_000 },
  });
  const gas = useBalance({ address, chainId: aevum.id, query: { enabled: !!address, refetchInterval: 15_000 } });
  const mine = useIntents({ payer: address }, { enabled: !!address });
  const operator = useOperator(address);

  const locked = (mine.data ?? [])
    .filter((i) => ACTIVE_STATES.includes(i.state))
    .reduce((sum, i) => sum + i.amount, BigInt(0));
  const bond = operator.data?.totalBond ?? BigInt(0);
  const raw = usdc.data;
  const committed = locked + bond;
  const spendable = raw === undefined ? undefined : raw > committed ? raw - committed : BigInt(0);

  return {
    usdc: raw,
    gas: gas.data?.value,
    locked,
    bond,
    spendable,
    isLoading: usdc.isLoading || gas.isLoading,
    isError: usdc.isError || gas.isError,
    refetch: () => {
      void usdc.refetch();
      void gas.refetch();
    },
  };
}
