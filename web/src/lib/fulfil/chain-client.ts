import { createPublicClient, http, type Address, type Hex } from "viem";
import { getWalletClient, readContract, waitForTransactionReceipt, writeContract } from "@wagmi/core";
import { aevum, AEVUM_RPC, ERC20_ABI, ESCROW_ADDRESS, TX_TYPE, USDC } from "../chain";
import { wagmiConfig } from "../wagmi";
import { ESCROW_ABI } from "./contract";
import type { FulfilClient, CreateIntentInput, IntentFilter, SetMandateInput, TxResult } from "./client";
import type { Intent, IntentState, Mandate, Operator, SignedReceipt } from "./types";
import { FulfilError } from "./errors";

const publicClient = createPublicClient({
  chain: aevum,
  transport: http(AEVUM_RPC),
});

function requireEscrow(): Address {
  if (!ESCROW_ADDRESS) throw new FulfilError("NotImplemented", "Escrow contract address is not configured.");
  return ESCROW_ADDRESS;
}

function mapOnchainStatus(status: number): IntentState {
  // Contract IntentStatus: 0 None,1 Created,2 Funded,3 Accepted,4 Settled,5 Refunded,6 Disputed,7 Expired,8 Cancelled
  switch (status) {
    case 1:
    case 2:
      return "Open";
    case 3:
    case 6:
      return "Matched";
    case 4:
      return "Released";
    case 5:
    case 7:
      return "Refunded";
    case 8:
      return "Cancelled";
    default:
      return "Open";
  }
}

function toIntentIdHex(id: bigint): Hex {
  return `0x${id.toString(16).padStart(64, "0")}` as Hex;
}

function parseIntentId(id: Hex): bigint {
  try {
    return BigInt(id);
  } catch {
    throw new FulfilError("InvalidInput", "Invalid intent id.");
  }
}

async function getWallet() {
  const wc = await getWalletClient(wagmiConfig, { chainId: aevum.id });
  if (!wc) throw new FulfilError("NotAuthorized", "Connect your wallet first.");
  return wc;
}

export class ChainFulfilClient implements FulfilClient {
  readonly kind = "chain" as const;
  readonly account: Address | null;

  constructor(account: Address | null) {
    this.account = account;
  }

  now(): number {
    return Date.now();
  }

  private notImplemented(msg = "On-chain writes are not implemented in this build yet."): never {
    throw new FulfilError("NotImplemented", msg);
  }

  async getIntent(id: Hex): Promise<Intent | null> {
    try {
      const escrow = requireEscrow();
      const intentId = parseIntentId(id);
      const data = (await readContract(wagmiConfig, {
        address: escrow,
        abi: ESCROW_ABI,
        functionName: "getIntent",
        args: [intentId],
      })) as any;
      if (!data) return null;
      const state = mapOnchainStatus(Number(data.status));
      const amount = BigInt(data.amount ?? 0);
      const deadline = Number(data.deadline ?? 0) * 1000;
      const createdAt = deadline ? Math.max(0, deadline - 7 * 24 * 60 * 60 * 1000) : this.now();
      return {
        id,
        payer: data.payer as Address,
        agent: null,
        operator: data.operator && data.operator !== "0x0000000000000000000000000000000000000000" ? (data.operator as Address) : null,
        amount,
        localAmount: BigInt(0),
        currency: "NGN",
        rail: "ngn-bank-sim",
        rate: BigInt(0),
        fee: BigInt(0),
        beneficiaryHash: (data.beneficiaryHash ?? ("0x" + "0".repeat(64))) as Hex,
        verifiedNameHash: ("0x" + "0".repeat(64)) as Hex,
        deadline,
        createdAt,
        matchedAt: state === "Matched" || state === "Released" || state === "Refunded" ? createdAt : null,
        proofSubmittedAt: null,
        challengeEndsAt: data.challengeEndsAt ? Number(data.challengeEndsAt) * 1000 : null,
        closedAt: state === "Released" || state === "Refunded" || state === "Cancelled" ? deadline : null,
        state,
        receipt: null,
        penalty: BigInt(0),
        txs: [],
      };
    } catch (e) {
      if (e instanceof FulfilError) throw e;
      return null;
    }
  }

  async listIntents(_filter: IntentFilter): Promise<Intent[]> {
    // No indexer: cannot enumerate reliably without events. Return empty for now.
    return [];
  }

  async approveUsdc(amount: bigint): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const hash = await wc.writeContract({
      address: USDC.address,
      abi: ERC20_ABI,
      functionName: "approve",
      args: [escrow, amount],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async allowance(owner: Address): Promise<bigint> {
    try {
      const escrow = requireEscrow();
      const v = (await readContract(wagmiConfig, {
        address: USDC.address,
        abi: ERC20_ABI,
        functionName: "allowance",
        args: [owner, escrow],
      })) as bigint;
      return v ?? BigInt(0);
    } catch {
      return BigInt(0);
    }
  }

  async createIntent(input: CreateIntentInput): Promise<{ id: Hex; txHash: Hex }> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const account = wc.account.address as Address;
    // Use a simple on-chain id strategy: read nextIntentId then submit (best effort).
    const nextId = (await readContract(wagmiConfig, {
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "nextIntentId",
    })) as bigint;
    const intentId = nextId + BigInt(1);
    const deadlineSec = BigInt(Math.floor(input.deadline / 1000));
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "createIntent",
      args: [intentId, input.amount, input.beneficiaryHash, deadlineSec, BigInt(0)],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    // fundIntent
    const fundHash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "fundIntent",
      args: [intentId],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash: fundHash, chainId: aevum.id });
    return { id: toIntentIdHex(intentId), txHash: hash };
  }

  async createIntentFor(_owner: Address, _input: CreateIntentInput): Promise<{ id: Hex; txHash: Hex }> {
    this.notImplemented("Agent-created intents are not fully supported on-chain in this build yet.");
  }

  async acceptIntent(id: Hex): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const intentId = parseIntentId(id);
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "acceptIntent",
      args: [intentId],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async submitReceipt(_id: Hex, _receipt: SignedReceipt): Promise<TxResult> {
    // Requires off-chain attester producing contract-matching EIP-712; not wired here.
    this.notImplemented("Submitting contract receipts on-chain is not wired in this build (attester schema mismatch).");
  }

  async confirmDelivery(id: Hex): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const intentId = parseIntentId(id);
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "confirmDelivery",
      args: [intentId],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async release(id: Hex): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const intentId = parseIntentId(id);
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "releaseToOperator",
      args: [intentId],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async refundExpired(id: Hex): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const intentId = parseIntentId(id);
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "refundPayer",
      args: [intentId],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async cancelIntent(id: Hex): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const intentId = parseIntentId(id);
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "cancelIntent",
      args: [intentId],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async getOperator(addr: Address): Promise<Operator> {
    try {
      const escrow = requireEscrow();
      const data = (await readContract(wagmiConfig, {
        address: escrow,
        abi: ESCROW_ABI,
        functionName: "getOperator",
        args: [addr],
      })) as any;
      const staked = BigInt(data?.staked ?? 0);
      const reserved = BigInt(data?.reserved ?? 0);
      return {
        address: addr,
        totalBond: staked,
        reservedBond: reserved,
        availableBond: staked > reserved ? staked - reserved : BigInt(0),
        stats: { completed: 0, refunded: 0, active: 0, volume: BigInt(0), penalties: BigInt(0) },
      };
    } catch {
      return {
        address: addr,
        totalBond: BigInt(0),
        reservedBond: BigInt(0),
        availableBond: BigInt(0),
        stats: { completed: 0, refunded: 0, active: 0, volume: BigInt(0), penalties: BigInt(0) },
      };
    }
  }

  async stakeBond(amount: bigint): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    // register if needed? best effort: try register then stake
    try {
      const regHash = await wc.writeContract({
        address: escrow,
        abi: ESCROW_ABI,
        functionName: "registerOperator",
        args: [],
        chain: aevum,
        account: wc.account,
        type: TX_TYPE,
      });
      await waitForTransactionReceipt(wagmiConfig, { hash: regHash, chainId: aevum.id });
    } catch {
      // ignore if already registered
    }
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "stake",
      args: [amount],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async withdrawBond(amount: bigint): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "unstake",
      args: [amount],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async getMandate(owner: Address, agent: Address): Promise<Mandate | null> {
    try {
      const escrow = requireEscrow();
      const res = (await readContract(wagmiConfig, {
        address: escrow,
        abi: ESCROW_ABI,
        functionName: "getMandateFor",
        args: [owner, agent],
      })) as any;
      const id = res?.[0] ? BigInt(res[0]) : BigInt(0);
      if (!id || id === BigInt(0)) return null;
      const m = res?.[1];
      if (!m) return null;
      return {
        owner,
        agent: m.agent as Address,
        perPaymentCap: BigInt(m.maxPerIntent ?? 0),
        dailyCap: BigInt(m.maxTotal ?? 0),
        allowedRails: ["ngn-bank-sim"],
        expiresAt: Number(m.expiresAt ?? 0) * 1000,
        manualConfirmAbove: null,
        revoked: Boolean(m.revoked),
        createdAt: 0,
      };
    } catch {
      return null;
    }
  }

  async listMandates(_owner: Address): Promise<Mandate[]> {
    // Would require event indexing; not implemented.
    return [];
  }

  async setMandate(input: SetMandateInput): Promise<TxResult> {
    const wc = await getWallet();
    const escrow = requireEscrow();
    const expiresAtSec = BigInt(Math.floor(input.expiresAt / 1000));
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "createMandate",
      args: [input.agent, input.perPaymentCap, input.dailyCap, expiresAtSec],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }

  async revokeMandate(agent: Address): Promise<TxResult> {
    // Need mandateId; try to resolve via getMandateFor
    if (!this.account) throw new FulfilError("NotAuthorized", "Connect your wallet first.");
    const m = await this.getMandate(this.account, agent);
    if (!m) throw new FulfilError("MandateNotFound", "No mandate found for this agent.");
    const wc = await getWallet();
    const escrow = requireEscrow();
    // find id again quickly
    const res = (await readContract(wagmiConfig, {
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "getMandateFor",
      args: [this.account, agent],
    })) as any;
    const id = BigInt(res?.[0] ?? 0);
    const hash = await wc.writeContract({
      address: escrow,
      abi: ESCROW_ABI,
      functionName: "revokeMandate",
      args: [id],
      chain: aevum,
      account: wc.account,
      type: TX_TYPE,
    });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: aevum.id });
    return { txHash: hash };
  }
}
