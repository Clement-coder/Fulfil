import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { aevum, AEVUM_RPC } from "./chain";

/** Browser wallets only (EIP-6963 discovery + generic injected). Aevum has no WebSocket RPC, so HTTP transport. */
export const wagmiConfig = createConfig({
  chains: [aevum],
  connectors: [injected()],
  transports: { [aevum.id]: http(AEVUM_RPC) },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
