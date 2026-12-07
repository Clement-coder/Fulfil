"use client";

import { useCallback, useMemo, useState } from "react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  formatUnits,
  parseUnits,
  type Address,
  type Hex,
} from "viem";

const FULFIL_ABI = [
  {
    type: "function",
    name: "stableToken",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "attester",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "challengePeriod",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "getIntent",
    stateMutability: "view",
    inputs: [{ name: "intentId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "payer", type: "address" },
          { name: "operator", type: "address" },
          { name: "token", type: "address" },
          { name: "amount", type: "uint256" },
          { name: "released", type: "uint256" },
          { name: "beneficiaryHash", type: "bytes32" },
          { name: "deadline", type: "uint64" },
          { name: "challengeEndsAt", type: "uint64" },
          { name: "status", type: "uint8" },
          { name: "receiptHash", type: "bytes32" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "createIntent",
    stateMutability: "nonpayable",
    inputs: [
      { name: "intentId", type: "uint256" },
      { name: "amount", type: "uint256" },
      { name: "beneficiaryHash", type: "bytes32" },
      { name: "deadline", type: "uint64" },
      { name: "mandateId", type: "uint256" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "fundIntent",
    stateMutability: "nonpayable",
    inputs: [{ name: "intentId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "acceptIntent",
    stateMutability: "nonpayable",
    inputs: [{ name: "intentId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "registerOperator",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    name: "stake",
    stateMutability: "nonpayable",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
  },
] as const;

const ERC20_ABI = [
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
] as const;

const STATUS_LABEL: Record<number, string> = {
  0: "None",
  1: "Created",
  2: "Funded",
  3: "Accepted",
  4: "Settled",
  5: "Refunded",
  6: "Disputed",
  7: "Expired",
  8: "Cancelled",
};

export default function AppPage() {
  const [account, setAccount] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [log, setLog] = useState<string>("");
  const [escrowAddr, setEscrowAddr] = useState<string>("");
  const [tokenAddr, setTokenAddr] = useState<string>("");
  const [intentId, setIntentId] = useState<string>("1");
  const [amount, setAmount] = useState<string>("1");
  const [deadlineOffset, setDeadlineOffset] = useState<string>("86400");
  const [beneficiary, setBeneficiary] = useState<string>("beneficiary-demo");
  const [intentView, setIntentView] = useState<string>("");

  const append = (s: string) => setLog((prev) => (prev ? `${prev}\n${s}` : s));

  const getClients = useCallback(async () => {
    const eth = (window as { ethereum?: { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
    if (!eth) throw new Error("No wallet (window.ethereum) found");
    const walletClient = createWalletClient({ transport: custom(eth) });
    const [addr] = (await walletClient.requestAddresses()) as Address[];
    const chain = await walletClient.getChainId();
    const publicClient = createPublicClient({ transport: custom(eth) });
    return { walletClient, publicClient, addr: addr as Address, chainId: chain };
  }, []);

  const connect = useCallback(async () => {
    try {
      const { addr, chainId: cid } = await getClients();
      setAccount(addr);
      setChainId(cid);
      append(`Connected ${addr} (chainId ${cid})`);
    } catch (e) {
      append(`Connect error: ${String(e)}`);
    }
  }, [getClients]);

  const readTokenFromEscrow = useCallback(async () => {
    try {
      if (!escrowAddr) throw new Error("Set escrow address");
      const { publicClient } = await getClients();
      const t = (await publicClient.readContract({
        address: escrowAddr as Address,
        abi: FULFIL_ABI,
        functionName: "stableToken",
      })) as Address;
      setTokenAddr(t);
      append(`stableToken: ${t}`);
    } catch (e) {
      append(`readToken error: ${String(e)}`);
    }
  }, [escrowAddr, getClients]);

  const loadIntent = useCallback(async () => {
    try {
      if (!escrowAddr) throw new Error("Set escrow address");
      const { publicClient } = await getClients();
      const id = BigInt(intentId);
      const it = (await publicClient.readContract({
        address: escrowAddr as Address,
        abi: FULFIL_ABI,
        functionName: "getIntent",
        args: [id],
      })) as {
        payer: Address;
        operator: Address;
        token: Address;
        amount: bigint;
        released: bigint;
        beneficiaryHash: Hex;
        deadline: bigint;
        challengeEndsAt: bigint;
        status: number;
        receiptHash: Hex;
      };
      const view = [
        `status: ${STATUS_LABEL[it.status] ?? it.status}`,
        `payer: ${it.payer}`,
        `operator: ${it.operator}`,
        `amount: ${it.amount.toString()}`,
        `deadline: ${it.deadline.toString()}`,
        `beneficiaryHash: ${it.beneficiaryHash}`,
        `receiptHash: ${it.receiptHash}`,
        `challengeEndsAt: ${it.challengeEndsAt.toString()}`,
      ].join("\n");
      setIntentView(view);
      append(`Loaded intent ${intentId}`);
    } catch (e) {
      append(`loadIntent error: ${String(e)}`);
    }
  }, [escrowAddr, intentId, getClients]);

  const doCreate = useCallback(async () => {
    try {
      const { walletClient, addr } = await getClients();
      if (!escrowAddr) throw new Error("Set escrow address");
      const id = BigInt(intentId);
      const amt = parseUnits(amount || "0", 8);
      const dl = BigInt(Math.floor(Date.now() / 1000) + Number(deadlineOffset || "86400"));
      const hex = Array.from(new TextEncoder().encode(beneficiary))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .padEnd(64, "0")
        .slice(0, 64);
      const bh = `0x${hex}` as Hex;
      const hash = await walletClient.writeContract({
        account: addr,
        chain: null,
        address: escrowAddr as Address,
        abi: FULFIL_ABI,
        functionName: "createIntent",
        args: [id, amt, bh, dl, BigInt(0)],
      });
      append(`createIntent tx: ${hash}`);
    } catch (e) {
      append(`createIntent error: ${String(e)}`);
    }
  }, [amount, beneficiary, deadlineOffset, escrowAddr, getClients, intentId]);

  const doApprove = useCallback(async () => {
    try {
      const { walletClient, addr } = await getClients();
      if (!escrowAddr || !tokenAddr) throw new Error("Set escrow + token (read from escrow)");
      const amt = parseUnits(amount || "0", 8);
      const hash = await walletClient.writeContract({
        account: addr,
        chain: null,
        address: tokenAddr as Address,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [escrowAddr as Address, amt],
      });
      append(`approve tx: ${hash}`);
    } catch (e) {
      append(`approve error: ${String(e)}`);
    }
  }, [amount, escrowAddr, getClients, tokenAddr]);

  const doFund = useCallback(async () => {
    try {
      const { walletClient, addr } = await getClients();
      if (!escrowAddr) throw new Error("Set escrow address");
      const hash = await walletClient.writeContract({
        account: addr,
        chain: null,
        address: escrowAddr as Address,
        abi: FULFIL_ABI,
        functionName: "fundIntent",
        args: [BigInt(intentId)],
      });
      append(`fundIntent tx: ${hash}`);
    } catch (e) {
      append(`fund error: ${String(e)}`);
    }
  }, [escrowAddr, getClients, intentId]);

  const doRegister = useCallback(async () => {
    try {
      const { walletClient, addr } = await getClients();
      if (!escrowAddr) throw new Error("Set escrow address");
      const hash = await walletClient.writeContract({
        account: addr,
        chain: null,
        address: escrowAddr as Address,
        abi: FULFIL_ABI,
        functionName: "registerOperator",
        args: [],
      });
      append(`registerOperator tx: ${hash}`);
    } catch (e) {
      append(`register error: ${String(e)}`);
    }
  }, [escrowAddr, getClients]);

  const doStake = useCallback(async () => {
    try {
      const { walletClient, addr } = await getClients();
      if (!escrowAddr || !tokenAddr) throw new Error("Set escrow + token");
      const amt = parseUnits(amount || "0", 8);
      const hash = await walletClient.writeContract({
        account: addr,
        chain: null,
        address: tokenAddr as Address,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [escrowAddr as Address, amt],
      });
      append(`(stake step) approve tx: ${hash}`);
      const hash2 = await walletClient.writeContract({
        account: addr,
        chain: null,
        address: escrowAddr as Address,
        abi: FULFIL_ABI,
        functionName: "stake",
        args: [amt],
      });
      append(`stake tx: ${hash2}`);
    } catch (e) {
      append(`stake error: ${String(e)}`);
    }
  }, [amount, escrowAddr, getClients, tokenAddr]);

  const doAccept = useCallback(async () => {
    try {
      const { walletClient, addr } = await getClients();
      if (!escrowAddr) throw new Error("Set escrow address");
      const hash = await walletClient.writeContract({
        account: addr,
        chain: null,
        address: escrowAddr as Address,
        abi: FULFIL_ABI,
        functionName: "acceptIntent",
        args: [BigInt(intentId)],
      });
      append(`acceptIntent tx: ${hash}`);
    } catch (e) {
      append(`accept error: ${String(e)}`);
    }
  }, [escrowAddr, getClients, intentId]);

  return (
    <div className="min-h-screen bg-[#f6f5f2] px-6 py-10 text-[#1a1916]">
      <div className="mx-auto max-w-4xl space-y-8">
        <header>
          <p className="font-mono text-xs uppercase tracking-widest text-[#6b6860]">FULFIL · App (dev)</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Minimal on-chain console</h1>
          <p className="mt-2 text-sm text-[#4a4840]">
            Connect a wallet (e.g. injected). Set deployed <span className="font-mono">FulfilEscrow</span> address, then use
            actions. Amounts use 8 decimals (tUSD8-style).
          </p>
        </header>

        <section className="rounded-2xl border border-[#e0ded7] bg-white p-6 space-y-4">
          <h2 className="font-semibold">Connection</h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={connect}
              className="rounded-full bg-[#1a1916] px-5 py-2 text-sm text-[#f6f5f2]"
            >
              Connect wallet
            </button>
            <span className="text-sm text-[#4a4840] self-center">
              {account ? `${account} (chain ${chainId})` : "Not connected"}
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#e0ded7] bg-white p-6 space-y-4">
          <h2 className="font-semibold">Contracts</h2>
          <label className="block text-xs uppercase tracking-wide text-[#6b6860]">FulfilEscrow address</label>
          <input
            className="w-full rounded-lg border border-[#c9c6bd] px-3 py-2 font-mono text-sm"
            value={escrowAddr}
            onChange={(e) => setEscrowAddr(e.target.value)}
            placeholder="0x..."
          />
          <div className="flex flex-wrap gap-2 items-center">
            <button
              type="button"
              onClick={readTokenFromEscrow}
              className="rounded-full border border-[#1a1916] px-4 py-2 text-sm"
            >
              Read stableToken
            </button>
            <span className="font-mono text-xs break-all text-[#4a4840]">{tokenAddr || "—"}</span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#e0ded7] bg-white p-6 space-y-4">
          <h2 className="font-semibold">Intent</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#6b6860]">Intent ID (uint256)</label>
              <input className="mt-1 w-full rounded-lg border border-[#c9c6bd] px-3 py-2 text-sm" value={intentId} onChange={(e) => setIntentId(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-[#6b6860]">Amount (human, 8 decimals)</label>
              <input className="mt-1 w-full rounded-lg border border-[#c9c6bd] px-3 py-2 text-sm" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-[#6b6860]">Deadline offset (seconds)</label>
              <input className="mt-1 w-full rounded-lg border border-[#c9c6bd] px-3 py-2 text-sm" value={deadlineOffset} onChange={(e) => setDeadlineOffset(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-[#6b6860]">Beneficiary note (hashed, demo)</label>
              <input className="mt-1 w-full rounded-lg border border-[#c9c6bd] px-3 py-2 text-sm" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={doCreate} className="rounded-full bg-[#1a1916] px-4 py-2 text-sm text-[#f6f5f2]">createIntent</button>
            <button type="button" onClick={doApprove} className="rounded-full border border-[#1a1916] px-4 py-2 text-sm">approve token (amount)</button>
            <button type="button" onClick={doFund} className="rounded-full border border-[#1a1916] px-4 py-2 text-sm">fundIntent</button>
            <button type="button" onClick={loadIntent} className="rounded-full border border-[#1a1916] px-4 py-2 text-sm">loadIntent</button>
          </div>
          <pre className="whitespace-pre-wrap rounded-lg bg-[#f0efe9] p-4 text-xs">{intentView || "No intent loaded."}</pre>
        </section>

        <section className="rounded-2xl border border-[#e0ded7] bg-white p-6 space-y-4">
          <h2 className="font-semibold">Operator (demo)</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={doRegister} className="rounded-full border border-[#1a1916] px-4 py-2 text-sm">registerOperator</button>
            <button type="button" onClick={doStake} className="rounded-full border border-[#1a1916] px-4 py-2 text-sm">approve+stake (amount)</button>
            <button type="button" onClick={doAccept} className="rounded-full border border-[#1a1916] px-4 py-2 text-sm">acceptIntent</button>
          </div>
          <p className="text-xs text-[#6b6860]">Receipt signing/submission is attester-only off-chain in this MVP UI; use scripts or a signer service for EIP-712.</p>
        </section>

        <section className="rounded-2xl border border-[#e0ded7] bg-white p-6">
          <h2 className="font-semibold">Log</h2>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-[#1a1916] p-4 text-xs text-[#e8e6df]">{log || "—"}</pre>
        </section>
      </div>
    </div>
  );
}
