/**
 * Typed errors thrown by every FulfilClient. Codes mirror the revert reasons the
 * contract will use, so the UI can show the exact reason today and keep working
 * once the real client decodes reverts into the same codes.
 */
export const FULFIL_ERROR_CODES = [
  // contract rules from the spec
  "InvalidState",
  "DeadlinePassed",
  "InsufficientBond",
  "ReceiptMismatch",
  "ReceiptReplayed",
  "WrongAttester",
  "MandateExpired",
  "MandateRevoked",
  "PerPaymentCapExceeded",
  "DailyCapExceeded",
  "RailNotAllowed",
  "ReservedBondLocked",
  // supporting cases the flows also need
  "NotFound",
  "NotAuthorized",
  "MandateNotFound",
  "InsufficientAllowance",
  "InvalidInput",
  "NotImplemented",
] as const;

export type FulfilErrorCode = (typeof FULFIL_ERROR_CODES)[number];

export class FulfilError extends Error {
  readonly code: FulfilErrorCode;
  /** For ReceiptMismatch: the receipt field that did not match the intent. */
  readonly field?: string;

  constructor(code: FulfilErrorCode, message: string, field?: string) {
    super(message);
    this.name = "FulfilError";
    this.code = code;
    this.field = field;
  }

  /** Revert-style label, e.g. `ReceiptMismatch(amount)`. */
  get reason(): string {
    return this.field ? `${this.code}(${this.field})` : this.code;
  }
}

export const isFulfilError = (e: unknown): e is FulfilError => e instanceof FulfilError;

const FIELD_WORD: Record<string, string> = {
  intentId: "payment",
  amount: "amount",
  currency: "currency",
  rail: "payout method",
  beneficiaryHash: "recipient",
};

/** Everyday-language headline for each error code. */
const FRIENDLY: Record<FulfilErrorCode, (field?: string) => string> = {
  InvalidState: () => "That can’t be done right now",
  DeadlinePassed: () => "The deadline has passed",
  InsufficientBond: () => "Not enough deposit",
  ReceiptMismatch: (f) => `The proof doesn’t match the ${f ? (FIELD_WORD[f] ?? f) : "payment"}`,
  ReceiptReplayed: () => "This proof was already used",
  WrongAttester: () => "The proof isn’t from a trusted source",
  MandateExpired: () => "The AI spending limit has expired",
  MandateRevoked: () => "The AI spending limit was turned off",
  PerPaymentCapExceeded: () => "Over the limit for one payment",
  DailyCapExceeded: () => "Over today’s spending limit",
  RailNotAllowed: () => "That payout method isn’t allowed",
  ReservedBondLocked: () => "Part of your deposit is in use",
  NotFound: () => "Payment not found",
  NotAuthorized: () => "You can’t do this",
  MandateNotFound: () => "No AI spending limit set",
  InsufficientAllowance: () => "Approve the payment first",
  InvalidInput: () => "Please check the details",
  NotImplemented: () => "Not available yet",
};

/**
 * Plain-language message for any thrown value. `code` keeps the exact revert-style
 * reason (e.g. `ReceiptMismatch(amount)`) so demos can still show it.
 */
export function describeError(e: unknown): { title: string; detail: string; code?: string } {
  if (isFulfilError(e)) return { title: FRIENDLY[e.code](e.field), detail: e.message, code: e.reason };
  if (e instanceof Error) {
    // wallet rejections from wagmi/viem
    if (/rejected|denied/i.test(e.message)) return { title: "Request cancelled", detail: "You cancelled the request in your wallet." };
    return { title: "Something went wrong", detail: e.message.split("\n")[0] };
  }
  return { title: "Something went wrong", detail: String(e) };
}
