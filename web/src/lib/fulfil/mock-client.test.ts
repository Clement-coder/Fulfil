import { beforeEach, describe, expect, it } from "vitest";
import { parseUnits, type Address, type Hex } from "viem";
import { memoryStorage, type StorageLike } from "../storage";
import { attestPayout, impostorAttester, signReceipt } from "../rail/attester";
import { CHALLENGE_WINDOW_MS, MockFulfilClient } from "./mock-client";
import { FulfilError, type FulfilErrorCode } from "./errors";
import { getQuote } from "./quote";
import type { CreateIntentInput } from "./client";

const t = (v: string) => parseUnits(v, 6);
const PAYER: Address = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
const OPERATOR: Address = "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359";
const AGENT: Address = "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB";
const HOUR = 3_600_000;

let storage: StorageLike;
let wall: number;
let payer: MockFulfilClient;
let operator: MockFulfilClient;

const expectCode = async (p: Promise<unknown>, code: FulfilErrorCode, field?: string) => {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(FulfilError);
  expect((err as FulfilError).code).toBe(code);
  if (field) expect((err as FulfilError).field).toBe(field);
};

function intentInput(overrides: Partial<CreateIntentInput> = {}): CreateIntentInput {
  const q = getQuote(BigInt(25_000_000), wall);
  const { beneficiaryHash, verifiedNameHash } = payer.bank.registerBeneficiary({
    bankCode: "058",
    accountNumber: "0123456789",
    accountName: "ADAEZE OKAFOR",
  });
  return {
    amount: q.lockAmount,
    localAmount: q.localAmount,
    currency: "NGN",
    rail: "ngn-bank-sim",
    rate: q.rate,
    fee: q.fee,
    beneficiaryHash,
    verifiedNameHash,
    deadline: wall + HOUR,
    ...overrides,
  };
}

async function openIntent(overrides: Partial<CreateIntentInput> = {}): Promise<Hex> {
  const input = intentInput(overrides);
  await payer.approveTusd8(input.amount);
  return (await payer.createIntent(input)).id;
}

async function matchedIntent(): Promise<Hex> {
  const id = await openIntent();
  await operator.stakeBond(t("1000"));
  await operator.acceptIntent(id);
  return id;
}

async function validReceipt(id: Hex) {
  const intent = (await payer.getIntent(id))!;
  const payout = operator.bank.sendPayout(intent, operator.now());
  return attestPayout(payout, intent.rail);
}

beforeEach(() => {
  storage = memoryStorage();
  wall = Date.parse("2026-12-07T12:00:00Z");
  const clock = () => wall;
  payer = new MockFulfilClient(PAYER, { storage, clock, latencyMs: 0 });
  operator = payer.as(OPERATOR);
});

describe("happy path", () => {
  it("Open → Matched → ProofSubmitted → Released", async () => {
    const id = await openIntent();
    expect((await payer.getIntent(id))?.state).toBe("Open");

    await operator.stakeBond(t("1000"));
    await operator.acceptIntent(id);
    const matched = (await payer.getIntent(id))!;
    expect(matched.state).toBe("Matched");
    expect((await payer.getOperator(OPERATOR)).reservedBond).toBe(matched.amount);

    await operator.submitReceipt(id, await validReceipt(id));
    const proven = (await payer.getIntent(id))!;
    expect(proven.state).toBe("ProofSubmitted");
    expect(proven.challengeEndsAt).toBe(wall + CHALLENGE_WINDOW_MS);

    await expectCode(payer.release(id), "InvalidState");
    wall += CHALLENGE_WINDOW_MS;
    await payer.release(id);
    const released = (await payer.getIntent(id))!;
    expect(released.state).toBe("Released");

    const op = await payer.getOperator(OPERATOR);
    expect(op.reservedBond).toBe(BigInt(0));
    expect(op.stats.completed).toBe(1);
    expect(op.stats.volume).toBe(released.amount);
    expect(released.txs.map((x) => x.action)).toEqual(["created", "accepted", "receiptSubmitted", "released"]);
  });

  it("lets the payer confirm delivery to release early", async () => {
    const id = await matchedIntent();
    await operator.submitReceipt(id, await validReceipt(id));
    await expectCode(operator.confirmDelivery(id), "NotAuthorized");
    await payer.confirmDelivery(id);
    expect((await payer.getIntent(id))?.state).toBe("Released");
  });

  it("lists and filters intents", async () => {
    const a = await openIntent();
    const b = await matchedIntent();
    expect((await payer.listIntents({ payer: PAYER })).map((i) => i.id).sort()).toEqual([a, b].sort());
    expect((await payer.listIntents({ operator: OPERATOR })).map((i) => i.id)).toEqual([b]);
    expect((await payer.listIntents({ state: ["Open"] })).map((i) => i.id)).toEqual([a]);
  });
});

describe("creation rules", () => {
  it("requires an approval covering the amount", async () => {
    await expectCode(payer.createIntent(intentInput()), "InsufficientAllowance");
    const input = intentInput();
    await payer.approveTusd8(input.amount);
    await payer.createIntent(input);
    expect(await payer.allowance(PAYER)).toBe(BigInt(0));
  });
  it("rejects a deadline in the past", async () => {
    const input = intentInput({ deadline: wall });
    await payer.approveTusd8(input.amount);
    await expectCode(payer.createIntent(input), "DeadlinePassed");
  });
  it("rejects currencies without a rail", async () => {
    const input = intentInput({ currency: "KES" });
    await payer.approveTusd8(input.amount);
    await expectCode(payer.createIntent(input), "InvalidInput");
  });
  it("requires a connected account", async () => {
    await expectCode(new MockFulfilClient(null, { storage, latencyMs: 0 }).createIntent(intentInput()), "NotAuthorized");
  });
});

describe("accept rules", () => {
  it("needs enough available bond", async () => {
    const id = await openIntent();
    await operator.stakeBond(t("10"));
    await expectCode(operator.acceptIntent(id), "InsufficientBond");
  });
  it("can't accept after the deadline", async () => {
    const id = await openIntent();
    await operator.stakeBond(t("1000"));
    wall += HOUR + 1;
    await expectCode(operator.acceptIntent(id), "DeadlinePassed");
  });
  it("can't accept twice", async () => {
    const id = await matchedIntent();
    await expectCode(operator.acceptIntent(id), "InvalidState");
  });
});

describe("receipt verification", () => {
  it("rejects a receipt with the wrong amount: ReceiptMismatch(amount)", async () => {
    const id = await matchedIntent();
    const good = await validReceipt(id);
    const bad = await signReceipt({ ...good, amount: good.amount + BigInt(100_000) });
    await expectCode(operator.submitReceipt(id, bad), "ReceiptMismatch", "amount");
    expect((await payer.getIntent(id))?.state).toBe("Matched");
  });
  it("rejects other field mismatches with the field name", async () => {
    const id = await matchedIntent();
    const good = await validReceipt(id);
    const wrongBeneficiary = await signReceipt({ ...good, beneficiaryHash: ("0x" + "11".repeat(32)) as Hex });
    await expectCode(operator.submitReceipt(id, wrongBeneficiary), "ReceiptMismatch", "beneficiaryHash");
  });
  it("rejects a replayed receipt: ReceiptReplayed", async () => {
    const first = await matchedIntent();
    const receipt = await validReceipt(first);
    await operator.submitReceipt(first, receipt);
    const second = await openIntent();
    await operator.acceptIntent(second);
    await expectCode(operator.submitReceipt(second, receipt), "ReceiptReplayed");
  });
  it("rejects a receipt from another signer: WrongAttester", async () => {
    const id = await matchedIntent();
    const good = await validReceipt(id);
    const forged = await signReceipt(good, impostorAttester);
    await expectCode(operator.submitReceipt(id, forged), "WrongAttester");
  });
  it("rejects a receipt after the deadline", async () => {
    const id = await matchedIntent();
    const receipt = await validReceipt(id);
    wall += HOUR + 1;
    await expectCode(operator.submitReceipt(id, receipt), "DeadlinePassed");
  });
  it("only the matched operator may submit", async () => {
    const id = await matchedIntent();
    await expectCode(payer.submitReceipt(id, await validReceipt(id)), "NotAuthorized");
  });
});

describe("refunds, cancellation and terminal states", () => {
  it("refunds after the deadline and penalizes the bond", async () => {
    const id = await matchedIntent();
    await expectCode(payer.refundExpired(id), "InvalidState");
    wall += HOUR + 1;
    await payer.refundExpired(id);
    const refunded = (await payer.getIntent(id))!;
    expect(refunded.state).toBe("Refunded");
    expect(refunded.penalty).toBe(refunded.amount / BigInt(10));
    const op = await payer.getOperator(OPERATOR);
    expect(op.totalBond).toBe(t("1000") - refunded.penalty);
    expect(op.reservedBond).toBe(BigInt(0));
    expect(op.stats.refunded).toBe(1);
  });
  it("can't refund an Open intent (cancel it instead)", async () => {
    const id = await openIntent();
    wall += HOUR + 1;
    await expectCode(payer.refundExpired(id), "InvalidState");
    await payer.cancelIntent(id);
    expect((await payer.getIntent(id))?.state).toBe("Cancelled");
  });
  it("only the payer can cancel, and only while Open", async () => {
    const id = await openIntent();
    await expectCode(operator.cancelIntent(id), "NotAuthorized");
    const matched = await matchedIntent();
    await expectCode(payer.cancelIntent(matched), "InvalidState");
  });
  it("never changes a terminal state", async () => {
    const id = await openIntent();
    await payer.cancelIntent(id);
    await operator.stakeBond(t("1000"));
    await expectCode(operator.acceptIntent(id), "InvalidState");
    await expectCode(payer.cancelIntent(id), "InvalidState");
    await expectCode(payer.release(id), "InvalidState");
    await expectCode(payer.refundExpired(id), "InvalidState");
    expect((await payer.getIntent(id))?.state).toBe("Cancelled");
  });
  it("throws NotFound for unknown ids", async () => {
    await expectCode(payer.cancelIntent(("0x" + "00".repeat(32)) as Hex), "NotFound");
    expect(await payer.getIntent(("0x" + "00".repeat(32)) as Hex)).toBeNull();
  });
});

describe("bond", () => {
  it("withdraws only unreserved bond", async () => {
    const id = await matchedIntent();
    const amount = (await payer.getIntent(id))!.amount;
    await expectCode(operator.withdrawBond(t("1000")), "ReservedBondLocked");
    await expectCode(operator.withdrawBond(t("1001")), "InsufficientBond");
    await operator.withdrawBond(t("1000") - amount);
    expect((await payer.getOperator(OPERATOR)).availableBond).toBe(BigInt(0));
  });
});

describe("mandates (agent path)", () => {
  let agent: MockFulfilClient;
  const setMandate = (over: Partial<Parameters<MockFulfilClient["setMandate"]>[0]> = {}) =>
    payer.setMandate({
      agent: AGENT,
      perPaymentCap: t("500"),
      dailyCap: t("600"),
      allowedRails: ["ngn-bank-sim"],
      expiresAt: wall + 7 * 24 * HOUR,
      manualConfirmAbove: null,
      ...over,
    });
  const agentCreate = async (over: Partial<CreateIntentInput> = {}) => {
    const input = intentInput(over);
    await payer.approveTusd8(input.amount);
    return agent.createIntentFor(PAYER, input);
  };

  beforeEach(() => {
    agent = payer.as(AGENT);
  });

  it("creates intents for the owner within the mandate", async () => {
    await setMandate();
    const { id } = await agentCreate();
    const intent = (await payer.getIntent(id))!;
    expect(intent.payer).toBe(PAYER);
    expect(intent.agent).toBe(AGENT);
  });
  it("requires a mandate", async () => {
    await expectCode(agentCreate(), "MandateNotFound");
  });
  it("enforces the per-payment cap", async () => {
    await setMandate({ perPaymentCap: t("100"), dailyCap: t("600") });
    await expectCode(agentCreate(), "PerPaymentCapExceeded");
  });
  it("enforces the rolling daily cap", async () => {
    await setMandate();
    await agentCreate(); // ~159.5 tUSD8
    await agentCreate();
    await agentCreate();
    await expectCode(agentCreate(), "DailyCapExceeded");
    wall += 24 * HOUR + 1;
    await agentCreate({ deadline: wall + HOUR });
  });
  it("enforces allowed rails", async () => {
    await setMandate();
    await expectCode(agentCreate({ rail: "other-rail" as never }), "RailNotAllowed");
  });
  it("enforces expiry and revocation", async () => {
    await setMandate({ expiresAt: wall + HOUR });
    wall += HOUR;
    await expectCode(agentCreate({ deadline: wall + HOUR }), "MandateExpired");
    await setMandate({ expiresAt: wall + HOUR });
    await payer.revokeMandate(AGENT);
    await expectCode(agentCreate({ deadline: wall + HOUR }), "MandateRevoked");
    await expectCode(payer.revokeMandate(AGENT), "MandateRevoked");
  });
  it("validates mandate input", async () => {
    await expectCode(setMandate({ agent: PAYER }), "InvalidInput");
    await expectCode(setMandate({ dailyCap: t("10") }), "InvalidInput");
    await expectCode(setMandate({ allowedRails: [] }), "InvalidInput");
    await expectCode(setMandate({ expiresAt: wall }), "InvalidInput");
    expect(await payer.listMandates(PAYER)).toHaveLength(0);
  });
});

describe("time", () => {
  it("fast-forwards protocol time for demos", async () => {
    const before = payer.now();
    await payer.advanceTime(HOUR);
    expect(payer.now()).toBe(before + HOUR);
    expect(operator.now()).toBe(before + HOUR);
  });
});
