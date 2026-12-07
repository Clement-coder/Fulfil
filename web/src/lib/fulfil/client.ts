import type { Address, Hex } from "viem";
import type { Currency, Intent, IntentState, Mandate, Operator, RailId, SignedReceipt } from "./types";

export interface CreateIntentInput {
  /** tUSD8 to lock (principal + fee), 6-decimal minor units. */
  amount: bigint;
  /** Local-currency minor units for the beneficiary. */
  localAmount: bigint;
  currency: Currency;
  rail: RailId;
  rate: bigint;
  fee: bigint;
  beneficiaryHash: Hex;
  verifiedNameHash: Hex;
  /** Absolute deadline, ms since epoch. */
  deadline: number;
}

export interface IntentFilter {
  payer?: Address;
  operator?: Address;
  state?: IntentState[];
}

export interface SetMandateInput {
  agent: Address;
  perPaymentCap: bigint;
  dailyCap: bigint;
  allowedRails: RailId[];
  expiresAt: number;
  manualConfirmAbove: bigint | null;
}

export type TxResult = { txHash: Hex };

/**
 * Everything the UI needs from Fulfil. Phase 1 ships MockFulfilClient; the on-chain
 * client implements the same interface, so screens don't change when it lands.
 * Every write acts as the client's current account (the connected wallet).
 */
export interface FulfilClient {
  readonly kind: "mock" | "chain";
  readonly account: Address | null;
  /** Current protocol time in ms (the mock can fast-forward it for demos). */
  now(): number;

  getIntent(id: Hex): Promise<Intent | null>;
  listIntents(filter: IntentFilter): Promise<Intent[]>;
  /** ERC-20 approve so the escrow can pull tUSD8. Not in the original interface sketch, but the Lock funds step needs it. */
  approveTusd8(amount: bigint): Promise<TxResult>;
  allowance(owner: Address): Promise<bigint>;
  createIntent(input: CreateIntentInput): Promise<{ id: Hex; txHash: Hex }>;
  /** Agent path: the current account acts for `owner` and the owner's mandate is enforced. */
  createIntentFor(owner: Address, input: CreateIntentInput): Promise<{ id: Hex; txHash: Hex }>;
  acceptIntent(id: Hex): Promise<TxResult>;
  submitReceipt(id: Hex, receipt: SignedReceipt): Promise<TxResult>;
  confirmDelivery(id: Hex): Promise<TxResult>;
  release(id: Hex): Promise<TxResult>;
  refundExpired(id: Hex): Promise<TxResult>;
  cancelIntent(id: Hex): Promise<TxResult>;

  getOperator(addr: Address): Promise<Operator>;
  stakeBond(amount: bigint): Promise<TxResult>;
  withdrawBond(amount: bigint): Promise<TxResult>;

  getMandate(owner: Address, agent: Address): Promise<Mandate | null>;
  /** Lists an owner's mandates for Settings (the chain client will read these from events). */
  listMandates(owner: Address): Promise<Mandate[]>;
  setMandate(input: SetMandateInput): Promise<TxResult>;
  revokeMandate(agent: Address): Promise<TxResult>;
}
