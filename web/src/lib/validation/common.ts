import { z } from "zod";
import { getAddress, isAddress, parseUnits, type Address } from "viem";
import { TUSD8 } from "../chain";

export const MAX_TUSD8 = parseUnits("1000000", TUSD8.decimals);
export const MIN_NGN_KOBO = parseUnits("100", 2);
export const MAX_NGN_KOBO = parseUnits("5000000", 2);

export const DEADLINE_MIN_MINUTES = 15;
export const DEADLINE_MAX_MINUTES = 72 * 60;
export const DEMO_DEADLINE_MINUTES = 3;
export const isDemoMode = () => process.env.NEXT_PUBLIC_DEMO === "1";

const stripCommas = (v: unknown) => (typeof v === "string" ? v.replace(/,/g, "").trim() : v);

/** 0x address; accepts lowercase or a correct EIP-55 checksum, returns the checksummed form. */
export const addressSchema = z
  .string()
  .trim()
  .min(1, "Enter a wallet address")
  .refine((v) => isAddress(v, { strict: true }), "That doesn’t look like a valid wallet address (it starts with 0x)")
  .transform((v) => getAddress(v) as Address);

/**
 * tUSD8 amount typed as a decimal string → bigint minor units (6 decimals).
 * `max` adds a balance/availability ceiling with its own message.
 */
export function tusd8AmountSchema({ max, maxMessage = "That’s more than you have" }: { max?: bigint; maxMessage?: string } = {}) {
  return z
    .preprocess(stripCommas, z.string().min(1, "Enter an amount"))
    .pipe(z.string().regex(/^\d+(\.\d{1,6})?$/, "Enter a number, like 25 or 25.5"))
    .transform((v) => parseUnits(v, TUSD8.decimals))
    .pipe(
      z
        .bigint()
        .positive("Enter an amount above zero")
        .max(MAX_TUSD8, "Maximum is 1,000,000 tUSD8")
        .refine((v) => max === undefined || v <= max, maxMessage),
    );
}

/** NGN amount → integer kobo. ₦100 to ₦5,000,000, at most 2 decimals. */
export const ngnAmountSchema = z
  .preprocess(stripCommas, z.string().min(1, "Enter an amount"))
  .pipe(z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter an amount in naira, like 25000 or 25000.50"))
  .transform((v) => parseUnits(v, 2))
  .pipe(
    z
      .bigint()
      .min(MIN_NGN_KOBO, "Minimum is ₦100")
      .max(MAX_NGN_KOBO, "Maximum is ₦5,000,000"),
  );

/** NUBAN: exactly 10 digits. */
export const accountNumberSchema = z.string().trim().regex(/^\d{10}$/, "Account numbers have 10 digits");

export const bankCodeSchema = z.string().min(1, "Choose a bank");

/** Minutes from now: 15 min to 72 h, plus the 3-minute preset when NEXT_PUBLIC_DEMO=1. */
export function deadlineMinutesSchema(demo = isDemoMode()) {
  return z.coerce
    .number()
    .int("Whole minutes only")
    .refine(
      (m) => (m >= DEADLINE_MIN_MINUTES && m <= DEADLINE_MAX_MINUTES) || (demo && m === DEMO_DEADLINE_MINUTES),
      demo ? "Choose 3 minutes (demo), or between 15 minutes and 3 days" : "Choose between 15 minutes and 3 days",
    );
}
