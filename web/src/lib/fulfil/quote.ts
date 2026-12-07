import type { Currency, Quote } from "./types";

/**
 * Indicative pricing for Phase 1. Deterministic so demos and tests are repeatable.
 * The real client will fetch quotes from operators; the Quote shape stays the same.
 */
export const QUOTE_TTL_MS = 60_000;

/** Kobo per 1 tUSD8 (₦1,580.00). */
export const NGN_RATE = BigInt(158_000);
/** Operator fee: 0.8% of principal, at least 0.10 tUSD8. */
export const FEE_BPS = BigInt(80);
export const MIN_FEE = BigInt(100_000);

const TUSD8_UNIT = BigInt(1_000_000);
const BPS = BigInt(10_000);
const ceilDiv = (a: bigint, b: bigint) => (a + b - BigInt(1)) / b;

export function getQuote(localAmount: bigint, now: number, currency: Currency = "NGN"): Quote {
  if (currency !== "NGN") throw new Error(`${currency} is not available yet`);
  if (localAmount <= BigInt(0)) throw new Error("Amount must be greater than zero");
  const rate = NGN_RATE;
  // round the tUSD8 needed *up* so the operator is never short
  const principal = ceilDiv(localAmount * TUSD8_UNIT, rate);
  const pct = ceilDiv(principal * FEE_BPS, BPS);
  const fee = pct > MIN_FEE ? pct : MIN_FEE;
  const lockAmount = principal + fee;
  return {
    currency,
    localAmount,
    rate,
    principal,
    fee,
    lockAmount,
    operatorPayout: lockAmount,
    createdAt: now,
    expiresAt: now + QUOTE_TTL_MS,
  };
}

export const isQuoteExpired = (quote: Pick<Quote, "expiresAt">, now: number) => now >= quote.expiresAt;
