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
  { code: "044", name: "Access Bank" },
  { code: "063", name: "Access Bank (Diamond)" },
  { code: "023", name: "Citibank Nigeria" },
  { code: "050", name: "Ecobank Nigeria" },
  { code: "070", name: "Fidelity Bank" },
  { code: "011", name: "First Bank of Nigeria" },
  { code: "214", name: "First City Monument Bank (FCMB)" },
  { code: "058", name: "Guaranty Trust Bank (GTBank)" },
  { code: "030", name: "Heritage Bank" },
  { code: "301", name: "Jaiz Bank" },
  { code: "082", name: "Keystone Bank" },
  { code: "526", name: "Parallex Bank" },
  { code: "076", name: "Polaris Bank" },
  { code: "101", name: "Providus Bank" },
  { code: "125", name: "Rubies MFB" },
  { code: "221", name: "Stanbic IBTC Bank" },
  { code: "068", name: "Standard Chartered Bank" },
  { code: "232", name: "Sterling Bank" },
  { code: "100", name: "Suntrust Bank" },
  { code: "102", name: "Titan Trust Bank" },
  { code: "032", name: "Union Bank of Nigeria" },
  { code: "033", name: "United Bank for Africa (UBA)" },
  { code: "215", name: "Unity Bank" },
  { code: "035", name: "Wema Bank" },
  { code: "057", name: "Zenith Bank" },
  { code: "303", name: "Lotus Bank" },
  { code: "108", name: "SunTrust Bank" },
  { code: "327", name: "Paga" },
  { code: "50515", name: "Moniepoint MFB" },
  { code: "50211", name: "Kuda Bank" },
  { code: "566", name: "VFD Microfinance Bank" },
  { code: "999992", name: "OPay" },
  { code: "999991", name: "PalmPay" },
  { code: "120001", name: "9 Payment Service Bank (9PSB)" },
  { code: "110072", name: "Hope PSB" },
  { code: "120002", name: "MTN MoMo PSB" },
  { code: "305", name: "Globus Bank" },
  { code: "51211", name: "Sparkle Microfinance Bank" },
  { code: "090267", name: "Kredi Bank" },
] as const;

export type BankCode = (typeof SIM_BANKS)[number]["code"];

/** The simulated account directory (known demo accounts). */
const DIRECTORY: Record<string, string> = {
  "058:0123456789": "ADAEZE OKAFOR",
  "044:2034567891": "TUNDE BAKARE",
  "057:1029384756": "CHIDINMA EZE",
  "033:3012345678": "OLUWASEUN ADEYEMI",
  "011:3045678912": "IBRAHIM MUSA",
  "50211:2001122334": "NGOZI NNAMDI",
  "057:2098765431": "QUICKPAY VENTURES LTD",
  "999992:8123456789": "OPAY USER DEMO",
  "999991:9012345678": "PALMPAY USER DEMO",
};

const DEMO_NAMES = [
  "ADAEZE OKAFOR",
  "TUNDE BAKARE",
  "CHIDINMA EZE",
  "OLUWASEUN ADEYEMI",
  "IBRAHIM MUSA",
  "NGOZI NNAMDI",
  "QUICKPAY VENTURES LTD",
  "EMEKA JOHNSON",
  "FATIMA ABDULLAHI",
  "BOLA TINUBU (DEMO)",
  "CHIOMA ONYEKA",
  "YUSUF GARBA",
];

/** Sample accounts shown as hints in the UI so demos can find a valid account. */
export const SAMPLE_ACCOUNTS = Object.entries(DIRECTORY).map(([key, name]) => {
  const [bankCode, accountNumber] = key.split(":");
  return { bankCode, accountNumber, name };
});

export const bankName = (code: string) => SIM_BANKS.find((b) => b.code === code)?.name ?? `Bank ${code}`;

export function findAccountName(bankCode: string, accountNumber: string): string | null {
  const key = `${bankCode}:${accountNumber}`;
  if (DIRECTORY[key]) return DIRECTORY[key];
  // Simulated: any valid 10-digit account number resolves to a deterministic demo name.
  if (/^\d{10}$/.test(accountNumber)) {
    const h = BigInt(
      "0x" +
        Array.from(new TextEncoder().encode(key))
          .reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), "")
          .slice(0, 16),
    );
    const idx = Number(h % BigInt(DEMO_NAMES.length));
    return DEMO_NAMES[Math.abs(idx)] ?? "ACCOUNT HOLDER";
  }
  return null;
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
