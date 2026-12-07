/**
 * MockFulfilClient: a localStorage-backed stand-in for the FulfilEscrow contract.
 * It enforces the same rules the contract will and throws the same typed errors,
 * so every screen and demo scene works before deployment. Nothing here moves real
 * tUSD8, and every tx hash it returns is a mock hash (never an explorer link).
 */
import { encodePacked, getAddress, isAddressEqual, keccak256, type Address, type Hex } from "viem";
import { defaultStorage, parse, stringify, type StorageLike } from "../storage";
import { SimulatedBank } from "../rail/simulated-bank";
import { MOCK_ATTESTER_ADDRESS, receiptHash, recoverReceiptSigner } from "../rail/attester";
import { FulfilError } from "./errors";
import { mandateUsage, mandateViolation } from "./mandate";
import type { CreateIntentInput, FulfilClient, IntentFilter, SetMandateInput, TxResult } from "./client";
import {
  ENABLED_CURRENCIES,
  RAILS,
  TERMINAL_STATES,
  type Intent,
  type IntentAction,
  type IntentState,
  type Mandate,
  type Operator,
  type OperatorStats,
  type SignedReceipt,
} from "./types";

export const MOCK_STATE_KEY = "fulfil.mock.v1";
/** How long anyone can dispute a submitted receipt before release (short, for demos). */
export const CHALLENGE_WINDOW_MS = 60_000;
/** Bond penalty on refund: 10% of the intent amount. */
export const PENALTY_BPS = BigInt(1_000);

const ZERO = BigInt(0);
const BPS = BigInt(10_000);

interface OperatorRecord {
  totalBond: bigint;
  reservedBond: bigint;
  stats: OperatorStats;
}

interface MockState {
  version: 1;
  nonce: number;
  /** Demo fast-forward added to the wall clock. */
  timeOffsetMs: number;
  intents: Record<Hex, Intent>;
  operators: Record<Address, OperatorRecord>;
  mandates: Record<string, Mandate>;
  usedReceipts: Hex[];
  allowances: Record<Address, bigint>;
}

const emptyState = (): MockState => ({
  version: 1,
  nonce: 0,
  timeOffsetMs: 0,
  intents: {},
  operators: {},
  mandates: {},
  usedReceipts: [],
  allowances: {},
});

/** Plain words for states and receipt fields in error messages. */
const STATE_WORD: Record<IntentState, string> = {
  Open: "waiting for an operator",
  Matched: "being paid out",
  ProofSubmitted: "waiting for release",
  Released: "already completed",
  Cancelled: "cancelled",
  Refunded: "refunded",
};
const FIELD_WORD: Record<string, string> = {
  intentId: "payment",
  amount: "amount",
  currency: "currency",
  rail: "payout method",
  beneficiaryHash: "recipient",
};

const emptyStats = (): OperatorStats => ({ completed: 0, refunded: 0, active: 0, volume: ZERO, penalties: ZERO });
const mandateKey = (owner: Address, agent: Address) => `${owner.toLowerCase()}:${agent.toLowerCase()}`;

export interface MockClientOptions {
  storage?: StorageLike;
  /** Wall clock; tests inject a fake one. */
  clock?: () => number;
  /** Artificial latency per call so the UI shows pending states. */
  latencyMs?: number;
}

export class MockFulfilClient implements FulfilClient {
  readonly kind = "mock" as const;
  readonly account: Address | null;
  readonly bank: SimulatedBank;
  private readonly storage: StorageLike;
  private readonly clock: () => number;
  private readonly latencyMs: number;

  constructor(account: Address | null, { storage = defaultStorage(), clock = Date.now, latencyMs = 450 }: MockClientOptions = {}) {
    this.account = account ? getAddress(account) : null;
    this.storage = storage;
    this.clock = clock;
    this.latencyMs = latencyMs;
    this.bank = new SimulatedBank(storage);
  }

  /** Same chain state, acting as another account (e.g. the agent of a mandate). */
  as(account: Address): MockFulfilClient {
    return new MockFulfilClient(account, { storage: this.storage, clock: this.clock, latencyMs: this.latencyMs });
  }

  /* ---------- state plumbing ---------- */

  private read(): MockState {
    const raw = this.storage.getItem(MOCK_STATE_KEY);
    return raw ? parse<MockState>(raw) : emptyState();
  }

  private write(state: MockState) {
    this.storage.setItem(MOCK_STATE_KEY, stringify(state));
  }

  private async delay() {
    if (this.latencyMs > 0) await new Promise((r) => setTimeout(r, this.latencyMs));
  }

  now(): number {
    return this.clock() + this.read().timeOffsetMs;
  }

  private me(): Address {
    if (!this.account) throw new FulfilError("NotAuthorized", "Connect your wallet first.");
    return this.account;
  }

  private nextHash(state: MockState, tag: string): Hex {
    state.nonce += 1;
    return keccak256(encodePacked(["string", "uint256"], [tag, BigInt(state.nonce)]));
  }

  /** Runs one atomic "transaction": nothing is written if `fn` throws. */
  private async transact<T>(fn: (state: MockState, now: number, txHash: Hex) => T): Promise<T & TxResult> {
    await this.delay();
    const state = this.read();
    const now = this.clock() + state.timeOffsetMs;
    const txHash = this.nextHash(state, "fulfil.mock.tx");
    const result = fn(state, now, txHash);
    this.write(state);
    return { ...result, txHash };
  }

  private intentOf(state: MockState, id: Hex): Intent {
    const intent = state.intents[id];
    if (!intent) throw new FulfilError("NotFound", "We couldn’t find this payment.");
    return intent;
  }

  private operatorOf(state: MockState, addr: Address): OperatorRecord {
    const key = getAddress(addr);
    state.operators[key] ??= { totalBond: ZERO, reservedBond: ZERO, stats: emptyStats() };
    return state.operators[key];
  }

  private expectState(intent: Intent, ...allowed: IntentState[]) {
    if (!allowed.includes(intent.state)) {
      throw new FulfilError("InvalidState", `This payment is ${STATE_WORD[intent.state]}, so this step isn’t available.`);
    }
  }

  private log(intent: Intent, action: IntentAction, txHash: Hex, at: number, by: Address) {
    intent.txs.push({ action, txHash, at, by });
  }

  /* ---------- reads ---------- */

  async getIntent(id: Hex): Promise<Intent | null> {
    return this.read().intents[id] ?? null;
  }

  async listIntents({ payer, operator, state }: IntentFilter = {}): Promise<Intent[]> {
    return Object.values(this.read().intents)
      .filter((i) => (payer ? isAddressEqual(i.payer, payer) : true))
      .filter((i) => (operator ? i.operator !== null && isAddressEqual(i.operator, operator) : true))
      .filter((i) => (state ? state.includes(i.state) : true))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async allowance(owner: Address): Promise<bigint> {
    return this.read().allowances[getAddress(owner)] ?? ZERO;
  }

  async getOperator(addr: Address): Promise<Operator> {
    const rec = this.read().operators[getAddress(addr)];
    const totalBond = rec?.totalBond ?? ZERO;
    const reservedBond = rec?.reservedBond ?? ZERO;
    return {
      address: getAddress(addr),
      totalBond,
      reservedBond,
      availableBond: totalBond - reservedBond,
      stats: rec?.stats ?? emptyStats(),
    };
  }

  async getMandate(owner: Address, agent: Address): Promise<Mandate | null> {
    return this.read().mandates[mandateKey(owner, agent)] ?? null;
  }

  async listMandates(owner: Address): Promise<Mandate[]> {
    return Object.values(this.read().mandates)
      .filter((m) => isAddressEqual(m.owner, owner))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  /** Receipts already consumed on-chain (the replay demo picks one of these). */
  async usedReceipts(): Promise<SignedReceipt[]> {
    return Object.values(this.read().intents)
      .map((i) => i.receipt)
      .filter((r): r is SignedReceipt => r !== null);
  }

  /* ---------- token ---------- */

  async approveTusd8(amount: bigint): Promise<TxResult> {
    const me = this.me();
    if (amount < ZERO) throw new FulfilError("InvalidInput", "The amount can’t be negative.");
    return this.transact((state) => {
      state.allowances[me] = amount;
      return {};
    });
  }

  /* ---------- intents ---------- */

  private create(state: MockState, now: number, txHash: Hex, payer: Address, agent: Address | null, input: CreateIntentInput): Hex {
    if (input.amount <= ZERO || input.localAmount <= ZERO) throw new FulfilError("InvalidInput", "The amount must be more than zero.");
    if (!ENABLED_CURRENCIES.includes(input.currency)) throw new FulfilError("InvalidInput", `${input.currency} isn’t available yet.`);
    if (!RAILS.includes(input.rail)) throw new FulfilError("RailNotAllowed", `“${input.rail}” isn’t a payout method we support.`);
    if (input.deadline <= now) throw new FulfilError("DeadlinePassed", "Pick a deadline in the future.");

    const allowance = state.allowances[payer] ?? ZERO;
    if (allowance < input.amount) {
      throw new FulfilError("InsufficientAllowance", "Approve the tUSD8 first, then send the payment.");
    }
    state.allowances[payer] = allowance - input.amount;

    const id = keccak256(encodePacked(["string", "address", "uint256"], ["fulfil.mock.intent", payer, BigInt(state.nonce)]));
    const intent: Intent = {
      id,
      payer,
      agent,
      operator: null,
      amount: input.amount,
      localAmount: input.localAmount,
      currency: input.currency,
      rail: input.rail,
      rate: input.rate,
      fee: input.fee,
      beneficiaryHash: input.beneficiaryHash,
      verifiedNameHash: input.verifiedNameHash,
      deadline: input.deadline,
      createdAt: now,
      matchedAt: null,
      proofSubmittedAt: null,
      challengeEndsAt: null,
      closedAt: null,
      state: "Open",
      receipt: null,
      penalty: ZERO,
      txs: [],
    };
    this.log(intent, "created", txHash, now, agent ?? payer);
    state.intents[id] = intent;
    return id;
  }

  async createIntent(input: CreateIntentInput): Promise<{ id: Hex; txHash: Hex }> {
    const me = this.me();
    return this.transact((state, now, txHash) => ({ id: this.create(state, now, txHash, me, null, input) }));
  }

  async createIntentFor(owner: Address, input: CreateIntentInput): Promise<{ id: Hex; txHash: Hex }> {
    const agent = this.me();
    const payer = getAddress(owner);
    return this.transact((state, now, txHash) => {
      const mandate = state.mandates[mandateKey(payer, agent)] ?? null;
      const usage = mandateUsage(Object.values(state.intents), payer, agent, now);
      const violation = mandateViolation(mandate, { rail: input.rail, amount: input.amount, usage, now });
      if (violation) throw violation;
      return { id: this.create(state, now, txHash, payer, agent, input) };
    });
  }

  async acceptIntent(id: Hex): Promise<TxResult> {
    const me = this.me();
    return this.transact((state, now, txHash) => {
      const intent = this.intentOf(state, id);
      this.expectState(intent, "Open");
      if (now > intent.deadline) throw new FulfilError("DeadlinePassed", "This payment’s deadline has already passed.");
      const op = this.operatorOf(state, me);
      const available = op.totalBond - op.reservedBond;
      if (available < intent.amount) {
        throw new FulfilError("InsufficientBond", "Your free deposit isn’t enough to cover this payment. Add more deposit first.");
      }
      op.reservedBond += intent.amount;
      op.stats.active += 1;
      intent.operator = me;
      intent.matchedAt = now;
      intent.state = "Matched";
      this.log(intent, "accepted", txHash, now, me);
      return {};
    });
  }

  async submitReceipt(id: Hex, receipt: SignedReceipt): Promise<TxResult> {
    const me = this.me();
    // recover outside the atomic section (async), then check everything inside it
    const signer = await recoverReceiptSigner(receipt).catch(() => null);
    const hash = receiptHash(receipt);
    return this.transact((state, now, txHash) => {
      const intent = this.intentOf(state, id);
      if (!intent.operator || !isAddressEqual(intent.operator, me)) {
        throw new FulfilError("NotAuthorized", "Only the operator who took this payment can send its proof.");
      }
      this.expectState(intent, "Matched");
      if (now > intent.deadline) throw new FulfilError("DeadlinePassed", "The deadline passed before the proof arrived.");
      if (!signer || !isAddressEqual(signer, MOCK_ATTESTER_ADDRESS)) {
        throw new FulfilError("WrongAttester", "This proof wasn’t signed by the trusted payment checker.");
      }
      if (state.usedReceipts.includes(hash)) throw new FulfilError("ReceiptReplayed", "This proof was already used for another payment.");

      const checks: [field: string, ok: boolean][] = [
        ["intentId", receipt.intentId === intent.id],
        ["amount", receipt.amount === intent.localAmount],
        ["currency", receipt.currency === intent.currency],
        ["rail", receipt.rail === intent.rail],
        ["beneficiaryHash", receipt.beneficiaryHash === intent.beneficiaryHash],
      ];
      const bad = checks.find(([, ok]) => !ok);
      if (bad) throw new FulfilError("ReceiptMismatch", `The proof shows a different ${FIELD_WORD[bad[0]]} from this payment.`, bad[0]);

      state.usedReceipts.push(hash);
      intent.receipt = receipt;
      intent.proofSubmittedAt = now;
      intent.challengeEndsAt = now + CHALLENGE_WINDOW_MS;
      intent.state = "ProofSubmitted";
      this.log(intent, "receiptSubmitted", txHash, now, me);
      return {};
    });
  }

  private settle(state: MockState, intent: Intent, now: number) {
    const op = this.operatorOf(state, intent.operator!);
    op.reservedBond -= intent.amount;
    op.stats.active -= 1;
    op.stats.completed += 1;
    op.stats.volume += intent.amount;
    intent.state = "Released";
    intent.closedAt = now;
  }

  async confirmDelivery(id: Hex): Promise<TxResult> {
    const me = this.me();
    return this.transact((state, now, txHash) => {
      const intent = this.intentOf(state, id);
      if (!isAddressEqual(intent.payer, me)) throw new FulfilError("NotAuthorized", "Only the person who sent the payment can confirm it arrived.");
      this.expectState(intent, "ProofSubmitted");
      this.settle(state, intent, now);
      this.log(intent, "deliveryConfirmed", txHash, now, me);
      return {};
    });
  }

  async release(id: Hex): Promise<TxResult> {
    const me = this.me();
    return this.transact((state, now, txHash) => {
      const intent = this.intentOf(state, id);
      this.expectState(intent, "ProofSubmitted");
      if (intent.challengeEndsAt === null || now < intent.challengeEndsAt) {
        throw new FulfilError("InvalidState", "The review period isn’t over yet.");
      }
      this.settle(state, intent, now);
      this.log(intent, "released", txHash, now, me);
      return {};
    });
  }

  async refundExpired(id: Hex): Promise<TxResult> {
    const me = this.me();
    return this.transact((state, now, txHash) => {
      const intent = this.intentOf(state, id);
      this.expectState(intent, "Matched");
      if (now <= intent.deadline) throw new FulfilError("InvalidState", "You can refund once the deadline has passed.");
      const op = this.operatorOf(state, intent.operator!);
      const due = (intent.amount * PENALTY_BPS) / BPS;
      const penalty = due < op.totalBond ? due : op.totalBond;
      op.reservedBond -= intent.amount;
      op.totalBond -= penalty;
      op.stats.active -= 1;
      op.stats.refunded += 1;
      op.stats.penalties += penalty;
      intent.penalty = penalty;
      intent.state = "Refunded";
      intent.closedAt = now;
      this.log(intent, "refunded", txHash, now, me);
      return {};
    });
  }

  async cancelIntent(id: Hex): Promise<TxResult> {
    const me = this.me();
    return this.transact((state, now, txHash) => {
      const intent = this.intentOf(state, id);
      if (!isAddressEqual(intent.payer, me)) throw new FulfilError("NotAuthorized", "Only the person who sent the payment can cancel it.");
      this.expectState(intent, "Open");
      intent.state = "Cancelled";
      intent.closedAt = now;
      this.log(intent, "cancelled", txHash, now, me);
      return {};
    });
  }

  /* ---------- operator bond ---------- */

  async stakeBond(amount: bigint): Promise<TxResult> {
    const me = this.me();
    if (amount <= ZERO) throw new FulfilError("InvalidInput", "The deposit must be more than zero.");
    return this.transact((state) => {
      this.operatorOf(state, me).totalBond += amount;
      return {};
    });
  }

  async withdrawBond(amount: bigint): Promise<TxResult> {
    const me = this.me();
    if (amount <= ZERO) throw new FulfilError("InvalidInput", "The amount must be more than zero.");
    return this.transact((state) => {
      const op = this.operatorOf(state, me);
      if (amount > op.totalBond) throw new FulfilError("InsufficientBond", "That’s more than your whole deposit.");
      if (amount > op.totalBond - op.reservedBond) {
        throw new FulfilError("ReservedBondLocked", "Part of your deposit is holding active payments. You can only withdraw the free part.");
      }
      op.totalBond -= amount;
      return {};
    });
  }

  /* ---------- mandates ---------- */

  async setMandate(input: SetMandateInput): Promise<TxResult> {
    const owner = this.me();
    const agent = getAddress(input.agent);
    return this.transact((state, now) => {
      if (isAddressEqual(agent, owner)) throw new FulfilError("InvalidInput", "The AI assistant needs a different address from your wallet.");
      if (input.perPaymentCap <= ZERO) throw new FulfilError("InvalidInput", "The limit per payment must be more than zero.");
      if (input.dailyCap < input.perPaymentCap) throw new FulfilError("InvalidInput", "The daily limit must be at least the limit per payment.");
      if (input.expiresAt <= now) throw new FulfilError("InvalidInput", "Pick an end date in the future.");
      if (input.allowedRails.length === 0) throw new FulfilError("InvalidInput", "Allow at least one payout method.");
      state.mandates[mandateKey(owner, agent)] = {
        owner,
        agent,
        perPaymentCap: input.perPaymentCap,
        dailyCap: input.dailyCap,
        allowedRails: [...input.allowedRails],
        expiresAt: input.expiresAt,
        manualConfirmAbove: input.manualConfirmAbove,
        revoked: false,
        createdAt: now,
      };
      return {};
    });
  }

  async revokeMandate(agent: Address): Promise<TxResult> {
    const owner = this.me();
    return this.transact((state) => {
      const mandate = state.mandates[mandateKey(owner, agent)];
      if (!mandate) throw new FulfilError("MandateNotFound", "There’s no spending limit for this AI assistant.");
      if (mandate.revoked) throw new FulfilError("MandateRevoked", "This spending limit is already turned off.");
      mandate.revoked = true;
      return {};
    });
  }

  /* ---------- demo-only helpers (not part of FulfilClient) ---------- */

  /** Fast-forwards protocol time, e.g. to push an intent past its deadline. */
  async advanceTime(ms: number): Promise<void> {
    const state = this.read();
    state.timeOffsetMs += Math.max(0, ms);
    this.write(state);
  }

  isTerminal(intent: Intent) {
    return TERMINAL_STATES.includes(intent.state);
  }
}
