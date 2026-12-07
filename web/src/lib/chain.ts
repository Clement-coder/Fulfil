import { defineChain, type Address } from "viem";

export const AEVUM_RPC = "https://rpc-test.qday.info";
export const AEVUM_EXPLORER = "https://explorer-test.qday.info";

/** QDay Aevum Testnet. HTTPS RPC only (no WebSocket endpoint). */
export const aevum = defineChain({
  id: 44005,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "tQDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: { default: { http: [AEVUM_RPC] } },
  blockExplorers: { default: { name: "Aevum explorer", url: AEVUM_EXPLORER } },
  testnet: true,
});

/** Aevum only accepts legacy transactions; pass this as `type` on every write. */
export const TX_TYPE = "legacy" as const;

export const TUSD8 = {
  address: "0x456569838f1d43009A91ebA4263147Afd7233483" as Address,
  symbol: "tUSD8",
  decimals: 6,
} as const;

export const TQDAY_DECIMALS = 18;
/** Below this much tQDAY the dashboard warns that gas may run out (0.01 tQDAY). */
export const LOW_GAS_THRESHOLD = BigInt(10) ** BigInt(16);

export const ERC20_BALANCE_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const explorerTx = (hash: string) => `${AEVUM_EXPLORER}/tx/${hash}`;
export const explorerAddress = (address: string) => `${AEVUM_EXPLORER}/address/${address}`;
