"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { explorerAddress } from "@/lib/chain";
import { shortHex } from "@/lib/format";
import { describeError } from "@/lib/fulfil/errors";
import { Icon } from "../icons";
import { Button } from "../ui/primitives";
import { useToast } from "../ui/Toaster";
import { cx } from "../ui/cx";

/** Deterministic gradient avatar for an address. */
export function AddressAvatar({ address, className }: { address: string; className?: string }) {
  const h = parseInt(address.slice(2, 8), 16) % 360;
  return (
    <span
      aria-hidden="true"
      className={cx("inline-block shrink-0 rounded-full", className ?? "size-6")}
      style={{ background: `conic-gradient(from ${h}deg, #cfff8a, #f8d35b, #ff7a1f, #cfff8a)` }}
    />
  );
}

export function ConnectButton({ size = "md", block }: { size?: "md" | "lg"; block?: boolean }) {
  const { connectors, connect, isPending, variables } = useConnect();
  const [open, setOpen] = useState(false);
  const toast = useToast();
  // EIP-6963 wallets first; the generic "Injected" fallback only when nothing announced itself
  const named = connectors.filter((c) => c.id !== "injected");
  const options = named.length ? named : connectors;
  const hasProvider = typeof window !== "undefined" && "ethereum" in window;

  const doConnect = (c: (typeof connectors)[number]) =>
    connect(
      { connector: c },
      {
        onSuccess: () => setOpen(false),
        onError: (e) => toast({ kind: "error", ...describeError(e) }),
      },
    );

  return (
    <div className="relative">
      <Button
        size={size}
        block={block}
        icon="wallet"
        loading={isPending}
        aria-expanded={open}
        onClick={() => (options.length === 1 && hasProvider ? doConnect(options[0]) : setOpen((o) => !o))}
      >
        Connect wallet
      </Button>
      {open && (
        <Popover onClose={() => setOpen(false)} className="right-0 w-[300px]">
          <p className="px-2 pb-2 pt-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/45">Pick your wallet</p>
          {hasProvider || named.length ? (
            <div className="grid gap-1">
              {options.map((c) => (
                <button
                  key={c.uid}
                  type="button"
                  onClick={() => doConnect(c)}
                  disabled={isPending}
                  className="flex items-center gap-3 rounded-[16px] p-2.5 text-left transition hover:bg-white/[.06] disabled:opacity-50"
                >
                  {c.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element -- wallet icons are data URIs from EIP-6963
                    <img src={c.icon} alt="" className="size-9 rounded-[11px]" />
                  ) : (
                    <span className="grid size-9 place-items-center rounded-[11px] bg-white/[.07] text-lime">
                      <Icon name="wallet" className="size-[18px]" />
                    </span>
                  )}
                  <span className="flex-1 text-[14px] text-white">{c.name === "Injected" ? "Wallet in this browser" : c.name}</span>
                  {isPending && variables?.connector === c ? <Icon name="clock" className="size-4 text-white/50" /> : <Icon name="arrowRight" className="size-4 text-lime" />}
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-[16px] bg-white/[.04] p-3.5 text-[13px] leading-relaxed text-white/65">
              We couldn’t find a wallet in this browser. Install MetaMask (or a similar wallet extension), then refresh this page.
              <a href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center gap-1.5 text-lime">
                Get MetaMask <Icon name="arrowUpRight" className="size-3.5" />
              </a>
            </div>
          )}
        </Popover>
      )}
    </div>
  );
}

/** Small floating panel styled like the landing page's dropdowns. Closes on outside click and Escape. */
export function Popover({ children, onClose, className }: { children: React.ReactNode; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.parentElement?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <div
      ref={ref}
      className={cx(
        "absolute top-[calc(100%+10px)] z-50 animate-rise rounded-[22px] bg-[#0d0e0c]/95 p-2 shadow-[0_0_0_1px_rgba(255,255,255,.08),inset_0_1px_0_rgba(255,255,255,.06),0_30px_80px_rgba(0,0,0,.55)] backdrop-blur-2xl",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function WalletButton() {
  const { address, isConnected, connector } = useAccount();
  const { disconnect } = useDisconnect();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isConnected || !address) return <ConnectButton />;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2.5 rounded-[12px] bg-white/[.035] pl-1.5 pr-2.5 text-[13px] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)] transition-colors hover:bg-white/[.06]"
      >
        <AddressAvatar address={address} className="size-7" />
        <span className="font-mono">{shortHex(address)}</span>
        <Icon name="chevronDown" className={cx("size-4 text-white/50 transition-transform duration-300", open && "rotate-180")} strokeWidth={2} />
      </button>
      {open && (
        <Popover onClose={() => setOpen(false)} className="right-0 w-[280px]">
          <div className="flex items-center gap-3 rounded-[16px] bg-white/[.04] p-3">
            <AddressAvatar address={address} className="size-9" />
            <div className="min-w-0">
              <p className="font-mono text-[13px] text-white">{shortHex(address, 8, 6)}</p>
              <p className="text-[11.5px] text-white/45">via {connector?.name ?? "wallet"}</p>
            </div>
          </div>
          <div className="mt-1 grid gap-0.5">
            <MenuRow icon={copied ? "check" : "copy"} onClick={copy}>
              {copied ? "Copied" : "Copy wallet address"}
            </MenuRow>
            <MenuRow icon="arrowUpRight" href={explorerAddress(address)} external>
              View on block explorer
            </MenuRow>
            <MenuRow icon="settings" href="/app/settings" onClick={() => setOpen(false)}>
              Settings
            </MenuRow>
            <MenuRow
              icon="logout"
              danger
              onClick={() => {
                setOpen(false);
                disconnect();
              }}
            >
              Disconnect wallet
            </MenuRow>
          </div>
        </Popover>
      )}
    </div>
  );
}

function MenuRow({
  icon,
  children,
  onClick,
  href,
  external,
  danger,
}: {
  icon: Parameters<typeof Icon>[0]["name"];
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  external?: boolean;
  danger?: boolean;
}) {
  // same feel as the landing page dropdown: the icon tile fills and an arrow slides in
  const cls = cx(
    "group flex w-full items-center gap-3 rounded-[14px] px-2 py-2 text-left text-[13.5px] transition-colors duration-300 hover:bg-white/[.06]",
    danger ? "text-[#ff8a70]" : "text-white/85 hover:text-white",
  );
  const inner = (
    <>
      <span
        className={cx(
          "grid size-8 shrink-0 place-items-center rounded-[10px] transition-[background,color,transform] duration-500 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-105",
          danger ? "bg-red/10 group-hover:bg-red/20" : "bg-lime/10 text-lime group-hover:bg-lime group-hover:text-[#0b0b0b]",
        )}
      >
        <Icon name={icon} className="size-4" />
      </span>
      <span className="flex-1">{children}</span>
      <Icon name="arrowRight" className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-60" />
    </>
  );
  if (href && external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={cls} onClick={onClick}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} onClick={onClick}>
      {inner}
    </button>
  );
}
