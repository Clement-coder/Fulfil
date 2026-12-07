/**
 * MOCK rail attester. Signs EIP-712 receipts with a throwaway key derived from a
 * public string, so anyone can reproduce it. Testnet demo only: never fund or reuse it.
 */
import { hashTypedData, keccak256, recoverTypedDataAddress, toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { aevum } from "../chain";
import type { ReceiptPayload, SignedReceipt } from "../fulfil/types";
import type { PayoutRecord } from "./simulated-bank";

export const mockAttester = privateKeyToAccount(keccak256(toHex("fulfil.mock-attester.v1")));
export const MOCK_ATTESTER_ADDRESS: Address = mockAttester.address;

/** Used by the demo tools and tests to produce a receipt from the wrong signer. */
export const impostorAttester = privateKeyToAccount(keccak256(toHex("fulfil.impostor-attester.v1")));

export const RECEIPT_DOMAIN = { name: "Fulfil", version: "1", chainId: aevum.id } as const;

export const RECEIPT_TYPES = {
  Receipt: [
    { name: "intentId", type: "bytes32" },
    { name: "amount", type: "uint256" },
    { name: "currency", type: "string" },
    { name: "rail", type: "string" },
    { name: "beneficiaryHash", type: "bytes32" },
    { name: "payoutRef", type: "string" },
    { name: "paidAt", type: "uint64" },
  ],
} as const;

const message = (p: ReceiptPayload) => ({
  intentId: p.intentId,
  amount: p.amount,
  currency: p.currency,
  rail: p.rail,
  beneficiaryHash: p.beneficiaryHash,
  payoutRef: p.payoutRef,
  paidAt: BigInt(p.paidAt),
});

/** Identifies a receipt for replay protection. */
export const receiptHash = (p: ReceiptPayload): Hex =>
  hashTypedData({ domain: RECEIPT_DOMAIN, types: RECEIPT_TYPES, primaryType: "Receipt", message: message(p) });

export async function signReceipt(payload: ReceiptPayload, signer: PrivateKeyAccount = mockAttester): Promise<SignedReceipt> {
  const signature = await signer.signTypedData({
    domain: RECEIPT_DOMAIN,
    types: RECEIPT_TYPES,
    primaryType: "Receipt",
    message: message(payload),
  });
  return { ...payload, attester: signer.address, signature };
}

export function recoverReceiptSigner(receipt: SignedReceipt): Promise<Address> {
  return recoverTypedDataAddress({
    domain: RECEIPT_DOMAIN,
    types: RECEIPT_TYPES,
    primaryType: "Receipt",
    message: message(receipt),
    signature: receipt.signature,
  });
}

/** The attester only signs what the simulated bank says was actually paid. */
export function attestPayout(payout: PayoutRecord, rail: ReceiptPayload["rail"]): Promise<SignedReceipt> {
  return signReceipt({
    intentId: payout.intentId,
    amount: payout.amount,
    currency: payout.currency,
    rail,
    beneficiaryHash: payout.beneficiaryHash,
    payoutRef: payout.payoutRef,
    paidAt: payout.paidAt,
  });
}
