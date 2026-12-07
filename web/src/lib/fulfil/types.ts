import type { Address, Hex } from "viem";

export const CURRENCIES = ["NGN", "KES", "GHS", "EUR", "PHP"] as const;
export type Currency = (typeof CURRENCIES)[number];
/** Only NGN has a (simulated) rail in Phase 1. */
export const ENABLED_CURRENCIES: readonly Currency[] = ["NGN"];

export const RAILS = ["ngn-bank-sim"] as const;
export type RailId = (typeof RAILS)[number];
export const RAIL_LABEL: Record<RailId, string> = {
  "ngn-bank-sim": "Bank transfer in naira · simulated",
};

/**
 * One-way lifecycle:
 *   Open → Matched → ProofSubmitted → Released
 *   Open → Cancelled
 *   Matched → Refunded (deadline passed without a valid receipt)
 */
export const INTENT_STATES = ["Open", "Matched", "ProofSubmitted", "Released", "Cancelled", "Refunded"] as const;
export type IntentState = (typeof INTENT_STATES)[number];
export const TERMINAL_STATES: readonly IntentState[] = ["Released", "Cancelled", "Refunded"];
export const ACTIVE_STATES: readonly IntentState[] = ["Open", "Matched", "ProofSubmitted"];

export type IntentAction =
  | "approved"
  | "created"
  | "accepted"
  | "receiptSubmitted"
  | "deliveryConfirmed"
  | "released"
  | "refunded"
  | "cancelled";

export interface TxRecord {
  action: IntentAction;
  txHash: Hex;
  at: number;
  by: Address;
}

/** What the attester signs: proof that the beneficiary was paid for one specific intent. */
export interface ReceiptPayload {
  intentId: Hex;
  /** Local-currency minor units paid out (kobo for NGN). */
  amount: bigint;
  currency: Currency;
  rail: RailId;
  beneficiaryHash: Hex;
  payoutRef: string;
  paidAt: number;
}

export interface SignedReceipt extends ReceiptPayload {
  attester: Address;
  signature: Hex;
}

export interface Intent {
  id: Hex;
  payer: Address;
  /** The agent that created it under a mandate, or null when the payer created it directly. */
  agent: Address | null;
  operator: Address | null;
  /** tUSD8 locked in escrow, 6-decimal minor units (principal + fee). */
  amount: bigint;
  /** Local-currency minor units the beneficiary should receive (kobo for NGN). */
  localAmount: bigint;
  currency: Currency;
  rail: RailId;
  /** Local minor units per 1 tUSD8 at quote time (kobo per tUSD8). */
  rate: bigint;
  /** Operator fee inside `amount`, tUSD8 minor units. */
  fee: bigint;
  /** keccak256(salt ‖ bankCode ‖ accountNumber). Raw details never live on the intent. */
  beneficiaryHash: Hex;
  /** keccak256(salt ‖ normalised verified account name). */
  verifiedNameHash: Hex;
  deadline: number;
  createdAt: number;
  matchedAt: number | null;
  proofSubmittedAt: number | null;
  challengeEndsAt: number | null;
  closedAt: number | null;
  state: IntentState;
  receipt: SignedReceipt | null;
  /** Bond penalty taken from the operator when the intent was refunded. */
  penalty: bigint;
  txs: TxRecord[];
}

export interface OperatorStats {
  completed: number;
  refunded: number;
  active: number;
  /** Total tUSD8 released to this operator. */
  volume: bigint;
  /** Total bond penalties taken. */
  penalties: bigint;
}

export interface Operator {
  address: Address;
  totalBond: bigint;
  reservedBond: bigint;
  availableBond: bigint;
  stats: OperatorStats;
}

export interface Mandate {
  owner: Address;
  agent: Address;
  perPaymentCap: bigint;
  dailyCap: bigint;
  allowedRails: RailId[];
  expiresAt: number;
  /** Payments above this need a manual confirmation in the UI; null = never. */
  manualConfirmAbove: bigint | null;
  revoked: boolean;
  createdAt: number;
}

export interface Quote {
  currency: Currency;
  localAmount: bigint;
  rate: bigint;
  principal: bigint;
  fee: bigint;
  /** tUSD8 the payer locks: principal + fee. */
  lockAmount: bigint;
  /** tUSD8 the operator receives on release. */
  operatorPayout: bigint;
  createdAt: number;
  expiresAt: number;
}
