import { isAddressEqual, type Address } from "viem";
import { FulfilError } from "./errors";
import type { Intent, Mandate, RailId } from "./types";

export const DAY_MS = 86_400_000;
export const MAX_MANDATE_MS = 90 * DAY_MS;

/** tUSD8 an agent has committed for `owner` in the rolling 24 h before `now` (cancelled intents excluded). */
export function mandateUsage(intents: Intent[], owner: Address, agent: Address, now: number): bigint {
  return intents
    .filter(
      (i) =>
        i.agent !== null &&
        isAddressEqual(i.agent, agent) &&
        isAddressEqual(i.payer, owner) &&
        i.createdAt > now - DAY_MS &&
        i.state !== "Cancelled",
    )
    .reduce((sum, i) => sum + i.amount, BigInt(0));
}

export const remainingDailyCap = (mandate: Mandate, usage: bigint) =>
  usage >= mandate.dailyCap ? BigInt(0) : mandate.dailyCap - usage;

/**
 * The deterministic mandate checks, in the order the contract applies them.
 * Returns the first violation, or null when the payment is allowed.
 */
export function mandateViolation(
  mandate: Mandate | null,
  { rail, amount, usage, now }: { rail: RailId; amount: bigint; usage: bigint; now: number },
): FulfilError | null {
  if (!mandate) return new FulfilError("MandateNotFound", "There’s no spending limit for this AI assistant. Set one in Settings.");
  if (mandate.revoked) return new FulfilError("MandateRevoked", "You turned off this AI assistant’s spending limit.");
  if (now >= mandate.expiresAt) return new FulfilError("MandateExpired", "This AI assistant’s spending limit has ended.");
  if (!mandate.allowedRails.includes(rail)) return new FulfilError("RailNotAllowed", `This spending limit doesn’t allow that payout method.`);
  if (amount > mandate.perPaymentCap) return new FulfilError("PerPaymentCapExceeded", "This payment is above the limit for one payment.");
  if (usage + amount > mandate.dailyCap) return new FulfilError("DailyCapExceeded", "This payment would go over today’s limit.");
  return null;
}
