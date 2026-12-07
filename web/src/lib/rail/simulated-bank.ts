/**
 * SIMULATED bank rail. Nothing here touches a real bank: account names come from a
 * fixed lookup table and "payouts" are records in local storage. Raw bank details
 * live only in this layer; intents carry nothing but salted hashes.
 */
import { encodePacked, keccak256, toHex, type Hex } from "viem";
import { normalizeName } from "../format";
import { parse, stringify, type StorageLike } from "../storage";
import type { Currency, Intent, SignedReceipt } from "../fulfil/types";

export const SIM_BANKS = [
  { code: "058", name: "GTBank" },
  { code: "044", name: "Access Bank" },
  { code: "057", name: "Zenith Bank" },
  { code: "033", name: "UBA" },
  { code: "011", name: "First Bank" },
  { code: "50211", name: "Kuda" },
] as const;

export type BankCode = (typeof SIM_BANKS)[number]["code"];

/** The simulated account directory. Any other bank/account pair fails lookup. */
const DIRECTORY: Record<string, string> = {
  "058:0123456789": "ADAEZE OKAFOR",
  "044:2034567891": "TUNDE BAKARE",
  "057:1029384756": "CHIDINMA EZE",
  "033:3012345678": "OLUWASEUN ADEYEMI",
  "011:3045678912": "IBRAHIM MUSA",
  "50211:2001122334": "NGOZI NNAMDI",
  "057:2098765431": "QUICKPAY VENTURES LTD",
};

/** Sample accounts shown as hints in the UI so demos can find a valid account. */
export const SAMPLE_ACCOUNTS = Object.entries(DIRECTORY).map(([key, name]) => {
  const [bankCode, accountNumber] = key.split(":");
  return { bankCode, accountNumber, name };
});

export const bankName = (code: string) => SIM_BANKS.find((b) => b.code === code)?.name ?? `Bank ${code}`;

export function findAccountName(bankCode: string, accountNumber: string): string | null {
  return DIRECTORY[`${bankCode}:${accountNumber}`] ?? null;
}

/** Simulated name enquiry, with latency so the UI shows its loading state. */
export async function lookupAccount(
  bankCode: string,
  accountNumber: string,
  { delayMs = 700 }: { delayMs?: number } = {},
): Promise<{ accountName: string } | null> {
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  const accountName = findAccountName(bankCode, accountNumber);
  return accountName ? { accountName } : null;
}

export function newSalt(): Hex {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export const beneficiaryHashOf = (salt: Hex, bankCode: string, accountNumber: string): Hex =>
  keccak256(encodePacked(["bytes32", "string", "string"], [salt, bankCode, accountNumber]));

export const verifiedNameHashOf = (salt: Hex, accountName: string): Hex =>
  keccak256(encodePacked(["bytes32", "string"], [salt, normalizeName(accountName)]));

interface BeneficiaryRecord {
  salt: Hex;
  bankCode: string;
  accountNumber: string;
  accountName: string;
}

export interface PayoutRecord {
  intentId: Hex;
  payoutRef: string;
  paidAt: number;
  amount: bigint;
  currency: Currency;
  beneficiaryHash: Hex;
}

interface BankState {
  beneficiaries: Record<Hex, BeneficiaryRecord>;
  payouts: Record<Hex, PayoutRecord>;
  /** Receipts the attester signed, waiting for the operator to submit them. */
  attestations: Record<Hex, SignedReceipt>;
}

const KEY = "fulfil.simbank.v1";

export class SimulatedBank {
  constructor(private storage: StorageLike) {}

  private read(): BankState {
    const raw = this.storage.getItem(KEY);
    const state = raw ? parse<Partial<BankState>>(raw) : {};
    return { beneficiaries: {}, payouts: {}, attestations: {}, ...state };
  }

  private write(state: BankState) {
    this.storage.setItem(KEY, stringify(state));
  }

  /** Stores raw details off-chain and returns the hashes that go on the intent. */
  registerBeneficiary(input: { bankCode: string; accountNumber: string; accountName: string; salt?: Hex }) {
    const salt = input.salt ?? newSalt();
    const beneficiaryHash = beneficiaryHashOf(salt, input.bankCode, input.accountNumber);
    const verifiedNameHash = verifiedNameHashOf(salt, input.accountName);
    const state = this.read();
    state.beneficiaries[beneficiaryHash] = {
      salt,
      bankCode: input.bankCode,
      accountNumber: input.accountNumber,
      accountName: input.accountName,
    };
    this.write(state);
    return { salt, beneficiaryHash, verifiedNameHash };
  }

  /** Display-safe description of a beneficiary: bank, masked account and verified name. */
  describeBeneficiary(hash: Hex): { bankName: string; last4: string; accountName: string } | null {
    const b = this.read().beneficiaries[hash];
    if (!b) return null;
    return { bankName: bankName(b.bankCode), last4: b.accountNumber.slice(-4), accountName: b.accountName };
  }

  /** "Sends" the local-currency payout for a matched intent. Simulated: nothing leaves this browser. */
  sendPayout(intent: Pick<Intent, "id" | "localAmount" | "currency" | "beneficiaryHash">, now: number): PayoutRecord {
    const state = this.read();
    if (!state.beneficiaries[intent.beneficiaryHash]) throw new Error("Simulated bank: unknown beneficiary");
    const existing = state.payouts[intent.id];
    if (existing) return existing;
    const payout: PayoutRecord = {
      intentId: intent.id,
      payoutRef: `SIM-${keccak256(encodePacked(["bytes32", "uint256"], [intent.id, BigInt(now)])).slice(2, 12).toUpperCase()}`,
      paidAt: now,
      amount: intent.localAmount,
      currency: intent.currency,
      beneficiaryHash: intent.beneficiaryHash,
    };
    state.payouts[intent.id] = payout;
    this.write(state);
    return payout;
  }

  getPayout(intentId: Hex): PayoutRecord | null {
    return this.read().payouts[intentId] ?? null;
  }

  saveAttestation(receipt: SignedReceipt) {
    const state = this.read();
    state.attestations[receipt.intentId] = receipt;
    this.write(state);
  }

  getAttestation(intentId: Hex): SignedReceipt | null {
    return this.read().attestations[intentId] ?? null;
  }
}
