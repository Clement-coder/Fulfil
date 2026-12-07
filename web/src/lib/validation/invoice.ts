import { z } from "zod";
import { accountNumberSchema, bankCodeSchema, ngnAmountSchema } from "./common";

export const invoiceTextSchema = z.object({
  text: z
    .string()
    .trim()
    .min(20, "Paste a bit more of the invoice (at least 20 characters)")
    .max(10_000, "That’s too long. Keep it under 10,000 characters"),
});

/** The extracted fields after the user reviews and edits them. */
export const invoiceFieldsSchema = z.object({
  payeeName: z.string().trim().min(1, "Enter who the invoice is from"),
  bankCode: bankCodeSchema,
  accountNumber: accountNumberSchema,
  amount: ngnAmountSchema,
  currency: z.literal("NGN", "Only NGN invoices can be paid right now"),
  dueDate: z.string().trim(),
});
export type InvoiceFieldsInput = z.input<typeof invoiceFieldsSchema>;
export type InvoiceFields = z.output<typeof invoiceFieldsSchema>;
