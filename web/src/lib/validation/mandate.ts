import { z } from "zod";
import { isAddressEqual, type Address } from "viem";
import { MAX_MANDATE_MS } from "../fulfil/mandate";
import { RAILS } from "../fulfil/types";
import { addressSchema, usdcAmountSchema } from "./common";

/**
 * Agent mandate form. `expiresAt` comes from a datetime-local input.
 * Rules: agent ≠ owner, perPayment > 0, dailyCap ≥ perPayment, expiry in the
 * future and at most 90 days out, at least one rail.
 */
export function mandateSchema(owner: Address, now: number) {
  return z
    .object({
      agent: addressSchema.refine((a) => !isAddressEqual(a, owner), "Use a different address from your own wallet"),
      perPaymentCap: usdcAmountSchema(),
      dailyCap: usdcAmountSchema(),
      allowedRails: z.array(z.enum(RAILS)).min(1, "Allow at least one payout method"),
      expiresAt: z
        .string()
        .min(1, "Choose an end date")
        .transform((v) => new Date(v).getTime())
        .pipe(
          z
            .number("Choose a valid date")
            .refine((t) => !Number.isNaN(t), "Choose a valid date")
            .refine((t) => t > now, "Choose a date in the future")
            .refine((t) => t <= now + MAX_MANDATE_MS, "Choose a date within 90 days"),
        ),
      manualConfirmAbove: z.union([z.literal("").transform(() => null), usdcAmountSchema()]),
    })
    .superRefine((v, ctx) => {
      if (v.dailyCap < v.perPaymentCap) {
        ctx.addIssue({ code: "custom", path: ["dailyCap"], message: "The daily limit must be at least the limit per payment" });
      }
    });
}
export type MandateFormInput = z.input<ReturnType<typeof mandateSchema>>;
export type MandateForm = z.output<ReturnType<typeof mandateSchema>>;
