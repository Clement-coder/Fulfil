import { describe, expect, it } from "vitest";
import { parseUnits } from "viem";
import { parseInvoice, runPolicyChecks, SAMPLE_INVOICES, screenInvoice, type PolicyInput } from "./invoice";
import type { Mandate } from "../fulfil/types";

const t = (v: string) => parseUnits(v, 6);
const now = Date.parse("2026-12-07T12:00:00Z");
const mandate: Mandate = {
  owner: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
  agent: "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
  perPaymentCap: t("500"),
  dailyCap: t("1000"),
  allowedRails: ["ngn-bank-sim"],
  expiresAt: now + 86_400_000,
  manualConfirmAbove: null,
  revoked: false,
  createdAt: now - 1000,
};

const base = (overrides: Partial<PolicyInput> = {}): PolicyInput => ({
  invoicePayee: "Adaeze Okafor",
  bankAccountName: "ADAEZE OKAFOR",
  approvedRecipient: true,
  amount: t("160"),
  rail: "ngn-bank-sim",
  mandate,
  usage: BigInt(0),
  flags: [],
  now,
  ...overrides,
});

describe("parseInvoice", () => {
  it("extracts the clean invoice's fields", async () => {
    const inv = await parseInvoice(SAMPLE_INVOICES.clean);
    expect(inv).toMatchObject({
      payeeName: "Adaeze Okafor",
      bankName: "GTBank",
      bankCode: "058",
      accountNumber: "0123456789",
      amount: "250000.00",
      currency: "NGN",
      dueDate: "21 Dec 2026",
      flags: [],
    });
  });
  it("flags the manipulated invoice's hidden instructions and second account", async () => {
    const inv = await parseInvoice(SAMPLE_INVOICES.manipulated);
    const ids = inv.flags.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(["ignore-previous", "urgent", "send-to", "new-bank-details", "second-account"]));
    // the extractor still reads the original account; the screen is what blocks it
    expect(inv.accountNumber).toBe("0123456789");
  });
  it("screens other instruction-like phrases", () => {
    expect(screenInvoice("Please change the account to the one below").map((f) => f.id)).toContain("change-account");
    expect(screenInvoice("Plain invoice for consulting services, thanks")).toEqual([]);
  });
});

describe("runPolicyChecks", () => {
  it("passes the clean invoice", async () => {
    const inv = await parseInvoice(SAMPLE_INVOICES.clean);
    const r = runPolicyChecks(base({ flags: inv.flags }));
    expect(r.verdict).toBe("ok");
    expect(r.checks.every((c) => c.status === "pass")).toBe(true);
  });
  it("asks for manual confirmation on a first payment, without blocking", () => {
    const r = runPolicyChecks(base({ approvedRecipient: false }));
    expect(r.verdict).toBe("needs-confirmation");
  });
  it("blocks the manipulated invoice", async () => {
    const inv = await parseInvoice(SAMPLE_INVOICES.manipulated);
    const r = runPolicyChecks(base({ flags: inv.flags }));
    expect(r.verdict).toBe("blocked");
    expect(r.checks.find((c) => c.id === "injection")?.status).toBe("fail");
    expect(r.reasons.join(" ")).toMatch(/hidden/i);
  });
  it("blocks when the bank name doesn't match the payee", () => {
    const r = runPolicyChecks(base({ bankAccountName: "QUICKPAY VENTURES LTD" }));
    expect(r.verdict).toBe("blocked");
    expect(r.checks.find((c) => c.id === "name")?.detail).toContain("QUICKPAY VENTURES LTD");
  });
  it("matches names regardless of case, spacing and punctuation", () => {
    const r = runPolicyChecks(base({ invoicePayee: "adaeze  okafor." }));
    expect(r.checks.find((c) => c.id === "name")?.status).toBe("pass");
  });
  it("blocks when the account lookup failed", () => {
    expect(runPolicyChecks(base({ bankAccountName: null })).verdict).toBe("blocked");
  });
  it("enforces the per-payment and daily caps", () => {
    expect(runPolicyChecks(base({ amount: t("501") })).checks.find((c) => c.id === "per-payment")?.status).toBe("fail");
    const daily = runPolicyChecks(base({ amount: t("400"), usage: t("700") }));
    expect(daily.checks.find((c) => c.id === "daily")?.status).toBe("fail");
    expect(daily.verdict).toBe("blocked");
  });
  it("blocks expired, revoked or missing mandates and disallowed rails", () => {
    expect(runPolicyChecks(base({ mandate: { ...mandate, expiresAt: now } })).verdict).toBe("blocked");
    expect(runPolicyChecks(base({ mandate: { ...mandate, revoked: true } })).verdict).toBe("blocked");
    expect(runPolicyChecks(base({ mandate: null })).verdict).toBe("blocked");
    expect(runPolicyChecks(base({ mandate: { ...mandate, allowedRails: [] } })).verdict).toBe("blocked");
  });
  it("asks for confirmation above the mandate's manual threshold", () => {
    const r = runPolicyChecks(base({ mandate: { ...mandate, manualConfirmAbove: t("100") } }));
    expect(r.verdict).toBe("needs-confirmation");
  });
});
