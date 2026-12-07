import { describe, expect, it } from "vitest";
import { parseUnits } from "viem";
import {
  accountNumberSchema,
  addressSchema,
  bankCodeSchema,
  deadlineMinutesSchema,
  ngnAmountSchema,
  tusd8AmountSchema,
} from "./common";
import { lockAmountSchema, payDetailsSchema, reviewSchema } from "./pay";
import { mandateSchema } from "./mandate";
import { stakeSchema, withdrawSchema } from "./bond";
import { invoiceFieldsSchema, invoiceTextSchema } from "./invoice";
import { recipientSchema, waitlistSchema } from "./misc";

const t = (v: string) => parseUnits(v, 6);
const OWNER = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
const AGENT = "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359";
const firstError = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe("addressSchema", () => {
  it("accepts checksummed and lowercase addresses and returns the checksum form", () => {
    expect(addressSchema.parse(OWNER)).toBe(OWNER);
    expect(addressSchema.parse(OWNER.toLowerCase())).toBe(OWNER);
  });
  it("rejects bad checksums and malformed input", () => {
    expect(addressSchema.safeParse("0x5AAeb6053F3E94C9b9A09f33669435E7Ef1BeAed").success).toBe(false);
    expect(addressSchema.safeParse("0x1234").success).toBe(false);
    expect(addressSchema.safeParse("").success).toBe(false);
  });
});

describe("tusd8AmountSchema", () => {
  const s = tusd8AmountSchema();
  it("parses to 6-decimal bigint", () => {
    expect(s.parse("12.5")).toBe(t("12.5"));
    expect(s.parse("1,000")).toBe(t("1000"));
    expect(s.parse("0.000001")).toBe(BigInt(1));
  });
  it("rejects zero, >6 decimals, > 1,000,000 and junk", () => {
    expect(s.safeParse("0").success).toBe(false);
    expect(s.safeParse("1.0000001").success).toBe(false);
    expect(s.safeParse("1000000.000001").success).toBe(false);
    expect(s.safeParse("abc").success).toBe(false);
    expect(s.safeParse("-1").success).toBe(false);
  });
  it("enforces a balance ceiling", () => {
    const withMax = tusd8AmountSchema({ max: t("10") });
    expect(withMax.safeParse("10").success).toBe(true);
    expect(firstError(withMax.safeParse("10.01"))).toBe("That’s more than you have");
  });
});

describe("ngnAmountSchema", () => {
  it("parses naira to kobo", () => {
    expect(ngnAmountSchema.parse("250,000.50")).toBe(BigInt(25_000_050));
    expect(ngnAmountSchema.parse("100")).toBe(BigInt(10_000));
  });
  it("enforces ₦100–₦5,000,000 and 2 decimals", () => {
    expect(firstError(ngnAmountSchema.safeParse("99.99"))).toBe("Minimum is ₦100");
    expect(firstError(ngnAmountSchema.safeParse("5000000.01"))).toBe("Maximum is ₦5,000,000");
    expect(ngnAmountSchema.safeParse("5000000").success).toBe(true);
    expect(ngnAmountSchema.safeParse("100.001").success).toBe(false);
  });
});

describe("bank details", () => {
  it("requires a 10-digit NUBAN and a bank", () => {
    expect(accountNumberSchema.safeParse("0123456789").success).toBe(true);
    expect(accountNumberSchema.safeParse("012345678").success).toBe(false);
    expect(accountNumberSchema.safeParse("01234567890").success).toBe(false);
    expect(accountNumberSchema.safeParse("01234a6789").success).toBe(false);
    expect(bankCodeSchema.safeParse("").success).toBe(false);
  });
});

describe("deadlineMinutesSchema", () => {
  it("allows 15 min to 72 h", () => {
    const s = deadlineMinutesSchema(false);
    expect(s.safeParse(15).success).toBe(true);
    expect(s.safeParse(4320).success).toBe(true);
    expect(s.safeParse(14).success).toBe(false);
    expect(s.safeParse(4321).success).toBe(false);
  });
  it("allows the 3-minute preset only in demo mode", () => {
    expect(deadlineMinutesSchema(false).safeParse(3).success).toBe(false);
    expect(deadlineMinutesSchema(true).safeParse(3).success).toBe(true);
    expect(deadlineMinutesSchema(true).safeParse(4).success).toBe(false);
  });
});

describe("payment flow schemas", () => {
  const details = {
    currency: "NGN",
    rail: "ngn-bank-sim",
    bankCode: "058",
    accountNumber: "0123456789",
    verifiedName: "ADAEZE OKAFOR",
    amount: "250000",
    deadlineMinutes: 60,
  };
  it("accepts valid details", () => {
    const r = payDetailsSchema(false).parse(details);
    expect(r.amount).toBe(BigInt(25_000_000));
  });
  it("requires a successful lookup and NGN", () => {
    expect(firstError(payDetailsSchema(false).safeParse({ ...details, verifiedName: "" }))).toBe(
      "Wait for the account name to load",
    );
    expect(payDetailsSchema(false).safeParse({ ...details, currency: "KES" }).success).toBe(false);
  });
  it("blocks Review → Lock when the quote expired or the beneficiary isn't confirmed", () => {
    const now = 1_000_000;
    expect(reviewSchema(now).safeParse({ quoteExpiresAt: now + 1, confirmBeneficiary: true }).success).toBe(true);
    expect(reviewSchema(now).safeParse({ quoteExpiresAt: now, confirmBeneficiary: true }).success).toBe(false);
    expect(reviewSchema(now).safeParse({ quoteExpiresAt: now + 1, confirmBeneficiary: false }).success).toBe(false);
  });
  it("caps the lock at the spendable balance", () => {
    expect(lockAmountSchema(t("100")).safeParse(t("100")).success).toBe(true);
    expect(lockAmountSchema(t("100")).safeParse(t("100.000001")).success).toBe(false);
    expect(lockAmountSchema(t("100")).safeParse(BigInt(0)).success).toBe(false);
  });
});

describe("mandateSchema", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  const iso = (ms: number) => new Date(ms).toISOString();
  const base = {
    agent: AGENT,
    perPaymentCap: "500",
    dailyCap: "2000",
    allowedRails: ["ngn-bank-sim"],
    expiresAt: iso(now + 7 * 86_400_000),
    manualConfirmAbove: "",
  };
  const s = mandateSchema(OWNER, now);
  it("accepts a valid mandate", () => {
    const r = s.parse(base);
    expect(r.perPaymentCap).toBe(t("500"));
    expect(r.manualConfirmAbove).toBeNull();
  });
  it("rejects the owner as agent", () => {
    expect(s.safeParse({ ...base, agent: OWNER }).success).toBe(false);
  });
  it("requires dailyCap ≥ perPayment > 0", () => {
    expect(firstError(s.safeParse({ ...base, dailyCap: "100" }))).toBe("The daily limit must be at least the limit per payment");
    expect(s.safeParse({ ...base, perPaymentCap: "0" }).success).toBe(false);
  });
  it("requires a future expiry within 90 days and at least one rail", () => {
    expect(s.safeParse({ ...base, expiresAt: iso(now - 1000) }).success).toBe(false);
    expect(s.safeParse({ ...base, expiresAt: iso(now + 91 * 86_400_000) }).success).toBe(false);
    expect(s.safeParse({ ...base, allowedRails: [] }).success).toBe(false);
  });
  it("parses the manual-confirmation threshold", () => {
    expect(s.parse({ ...base, manualConfirmAbove: "150" }).manualConfirmAbove).toBe(t("150"));
  });
});

describe("bond schemas", () => {
  it("limits stake to the balance", () => {
    expect(stakeSchema(t("50")).safeParse({ amount: "50" }).success).toBe(true);
    expect(stakeSchema(t("50")).safeParse({ amount: "50.5" }).success).toBe(false);
    expect(stakeSchema(t("50")).safeParse({ amount: "0" }).success).toBe(false);
  });
  it("limits withdrawals to unreserved bond", () => {
    expect(withdrawSchema(t("20")).safeParse({ amount: "20" }).success).toBe(true);
    expect(firstError(withdrawSchema(t("20")).safeParse({ amount: "21" }))).toBe("You can only withdraw the free part of your deposit");
  });
});

describe("invoice schemas", () => {
  it("bounds invoice text to 20–10,000 characters", () => {
    expect(invoiceTextSchema.safeParse({ text: "too short" }).success).toBe(false);
    expect(invoiceTextSchema.safeParse({ text: "x".repeat(20) }).success).toBe(true);
    expect(invoiceTextSchema.safeParse({ text: "x".repeat(10_001) }).success).toBe(false);
  });
  it("validates extracted fields", () => {
    const ok = { payeeName: "Adaeze Okafor", bankCode: "058", accountNumber: "0123456789", amount: "250000", currency: "NGN", dueDate: "" };
    expect(invoiceFieldsSchema.safeParse(ok).success).toBe(true);
    expect(invoiceFieldsSchema.safeParse({ ...ok, currency: "USD" }).success).toBe(false);
    expect(invoiceFieldsSchema.safeParse({ ...ok, payeeName: " " }).success).toBe(false);
  });
});

describe("misc schemas", () => {
  it("validates the waitlist email", () => {
    expect(waitlistSchema.safeParse({ email: "ada@example.com" }).success).toBe(true);
    expect(waitlistSchema.safeParse({ email: "ada@" }).success).toBe(false);
  });
  it("validates approved recipients", () => {
    const ok = { label: "Design studio", bankCode: "058", accountNumber: "0123456789", verifiedName: "ADAEZE OKAFOR" };
    expect(recipientSchema.safeParse(ok).success).toBe(true);
    expect(recipientSchema.safeParse({ ...ok, verifiedName: "" }).success).toBe(false);
    expect(recipientSchema.safeParse({ ...ok, label: "" }).success).toBe(false);
  });
});
