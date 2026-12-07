import { z } from "zod";
import { accountNumberSchema, bankCodeSchema } from "./common";

/** Landing page waitlist. */
export const waitlistSchema = z.object({
  email: z.email("Enter a valid email address"),
});
export type WaitlistInput = z.input<typeof waitlistSchema>;

/** Settings → approved recipients. `verifiedName` is set by the account lookup. */
export const recipientSchema = z.object({
  label: z.string().trim().min(1, "Give them a name you’ll recognise").max(40, "Keep the name under 40 characters"),
  bankCode: bankCodeSchema,
  accountNumber: accountNumberSchema,
  verifiedName: z.string().min(1, "Wait for the account name to load"),
});
export type RecipientInput = z.input<typeof recipientSchema>;
