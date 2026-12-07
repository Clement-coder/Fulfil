import { explorerTx } from "@/lib/chain";
import { shortHex } from "@/lib/format";
import { Icon } from "../icons";
import { MockBadge } from "./badges";

/** A transaction hash. Mock hashes are labelled and never link to the explorer. */
export function TxLink({ hash, mock }: { hash: string; mock: boolean }) {
  if (mock) {
    return (
      <span className="inline-flex items-center gap-2 font-mono text-[12px] text-white/70" title={hash}>
        {shortHex(hash, 8, 6)}
        <MockBadge />
      </span>
    );
  }
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 font-mono text-[12px] text-lime underline-offset-4 hover:underline"
    >
      {shortHex(hash, 8, 6)}
      <Icon name="arrowUpRight" className="size-3.5" />
    </a>
  );
}
