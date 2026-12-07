import { z } from "zod";
import { TUSD8 } from "../chain";
import { formatTusd8 } from "../format";
import { RAILS } from "../fulfil/types";
import { accountNumberSchema, bankCodeSchema, deadlineMinutesSchema, MAX_TUSD8, ngnAmountSchema } from "./common";

/** Step 1: details. `verifiedName` is filled by the account lookup, so Continue stays disabled until it succeeds. */
export function payDetailsSchema(demo?: boolean) {
  return z.object({
    currency: z.literal("NGN", "Only NGN is available right now"),
    rail: z.enum(RAILS, "Choose a payout method"),
    bankCode: bankCodeSchema,
    accountNumber: accountNumberSchema,
    verifiedName: z.string().min(1, "Wait for the account name to load"),
    amount: ngnAmountSchema,
    deadlineMinutes: deadlineMinutesSchema(demo),
  });
}
export type PayDetailsInput = z.input<ReturnType<typeof payDetailsSchema>>;
export type PayDetails = z.output<ReturnType<typeof payDetailsSchema>>;

/** Step 2: review. The quote must still be valid and the payer must confirm the beneficiary. */
export function reviewSchema(now: number) {
  return z.object({
    quoteExpiresAt: z.number().refine((t) => t > now, "This price has expired. Refresh it to continue."),
    confirmBeneficiary: z.literal(true, "Confirm the recipient is correct"),
  });
}

/** Step 3: the tUSD8 to lock must fit in what the wallet can spend. */
export function lockAmountSchema(spendable: bigint) {
  return z
    .bigint()
    .positive("There’s nothing to pay")
    .max(MAX_TUSD8, "Maximum is 1,000,000 tUSD8")
    .refine((v) => v <= spendable, {
      message: `You only have ${formatTusd8(spendable)} ${TUSD8.symbol} available`,
    });
}
