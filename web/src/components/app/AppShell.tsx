"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useAccount, useSwitchChain } from "wagmi";
import { aevum, USDC } from "@/lib/chain";
import { formatUsdc, shortHex } from "@/lib/format";
import { useIntents, useWalletBalances } from "@/lib/fulfil/react";
import { useRole, type Role } from "@/lib/local-store";
import { useMounted } from "@/lib/hooks/useMounted";
import { Coin, MarkSprite } from "../landing/Scene";
import { Icon, Mark, type IconName } from "../icons";
import { Banner, Button, Card, Kicker, Skeleton } from "../ui/primitives";
import { cx } from "../ui/cx";
import { AddressAvatar, ConnectButton, WalletButton } from "./WalletButton";
import a from "./app.module.css";

/* ================================================================
   Navigation model
   ================================================================ */

export interface NavItem {
  href: string;
  label: string;
  hint: string;
  icon: IconName;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "Overview", items: [{ href: "/app", label: "Home", hint: "Your balance and payments", icon: "home" }] },
  {
    label: "Send money",
    items: [
      { href: "/app/pay/person", label: "Send to a person", hint: "Friends, family, or sellers (NGN bank)", icon: "userCheck" },
      { href: "/app/pay", label: "Send to bank account", hint: "Pay any bank account in naira", icon: "send" },
      { href: "/app/pay/invoice", label: "Pay an invoice", hint: "AI reads it for you", icon: "chipSpark" },
    ],
  },
  { label: "Earn", items: [{ href: "/app/operator", label: "Operator", hint: "Deliver payouts, earn fees", icon: "userCheck" }] },
  { label: "Account", items: [{ href: "/app/settings", label: "Settings", hint: "Role, AI limits, trusted people", icon: "settings" }] },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

/** The most specific nav entry for the current path (payment pages fall back to Home). */
function activeItem(pathname: string | null): NavItem | null {
  if (!pathname) return null;
  const matches = ALL_ITEMS.filter((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));
  return matches.sort((x, y) => y.href.length - x.href.length)[0] ?? null;
}

/* ================================================================
   Shell
   ================================================================ */

export default function AppShell({ children }: { children: ReactNode }) {
  const mounted = useMounted();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  return (
    <div className="relative min-h-screen bg-[#050605]">
      <MarkSprite />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-[radial-gradient(60%_40%_at_75%_-5%,rgba(207,255,138,.07),transparent_70%)]" />
      <a
        href="#main"
        className="sr-only z-[90] rounded-[12px] bg-lime px-4 py-2 font-semibold text-[#0b0b0b] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className={cx(a.sidebar, "fixed inset-y-0 left-0 z-40 hidden w-[272px] lg:block")}>
        <Suspense fallback={<SidebarContent pathname={null} mounted={false} />}>
          <SidebarWithPath mounted={mounted} />
        </Suspense>
      </aside>

      <MobileDrawer open={drawerOpen} onClose={closeDrawer} mounted={mounted} />

      <div className="relative flex min-h-screen flex-col lg:pl-[272px]">
        <TopBar mounted={mounted} onMenu={() => setDrawerOpen(true)} />
        <main id="main" className="flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-8">
          <div className="mx-auto w-full max-w-[1180px]">{children}</div>
        </main>
        <Footer />
      </div>
    </div>
  );
}

/**
 * Wraps every app page. Shows that page's own skeleton until the app is running in the
 * browser and the wallet has reconnected, then the connect card or one-time role choice
 * if needed, and finally the page.
 */
export function AppGate({ skeleton, children }: { skeleton: ReactNode; children: ReactNode }) {
  const mounted = useMounted();
  const [ready, setReady] = useState(false);

  // every page opens with its skeleton for a moment (while its data loads), then the content fades in
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), PAGE_SKELETON_MS);
    return () => window.clearTimeout(id);
  }, []);
  // Next keeps pages you leave alive but hidden (React Activity) instead of unmounting them, so
  // reset here when the page is hidden: coming back to it shows the skeleton again too.
  useLayoutEffect(() => () => setReady(false), []);

  if (!mounted || !ready) return <>{skeleton}</>;
  return (
    <div className="animate-page-in">
      <Gate skeleton={skeleton}>{children}</Gate>
    </div>
  );
}

/** How long a page shows its skeleton when it opens. */
const PAGE_SKELETON_MS = 1000;

function Gate({ skeleton, children }: { skeleton: ReactNode; children: ReactNode }) {
  const { address, isConnected, isConnecting, isReconnecting, chainId } = useAccount();
  const [role, setRole] = useRole(address);
  const { switchChain, isPending } = useSwitchChain();

  if (isConnecting || isReconnecting) return <>{skeleton}</>;
  if (!isConnected || !address) return <ConnectCard />;
  if (!role) return <RoleChooser onChoose={setRole} />;

  return (
    <div className="flex flex-col gap-6">
      {chainId !== aevum.id && (
        <Banner
          tone="warn"
          icon="globe"
          title="Your wallet is on a different network"
          action={
            <Button size="sm" icon="refresh" loading={isPending} onClick={() => switchChain({ chainId: aevum.id })}>
              Switch network
            </Button>
          }
        >
          Fulfil runs on the {aevum.name}. Your balance still shows, but switch before you send anything.
        </Banner>
      )}
      {children}
    </div>
  );
}

/* ================================================================
   Sidebar
   ================================================================ */

function SidebarWithPath({ mounted, onNavigate }: { mounted: boolean; onNavigate?: () => void }) {
  return <SidebarContent pathname={usePathname()} mounted={mounted} onNavigate={onNavigate} />;
}

function SidebarContent({ pathname, mounted, onNavigate }: { pathname: string | null; mounted: boolean; onNavigate?: () => void }) {
  const active = activeItem(pathname);
  const [hovered, setHovered] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const blobRef = useRef<HTMLSpanElement>(null);
  const target = hovered ?? active?.href ?? null;

  // a soft highlight glides to the hovered item, then settles back on the current page
  useEffect(() => {
    const nav = navRef.current;
    const blob = blobRef.current;
    if (!nav || !blob) return;
    const place = () => {
      const el = target ? nav.querySelector<HTMLElement>(`[data-href="${target}"]`) : null;
      if (!el) {
        blob.style.opacity = "0";
        return;
      }
      blob.style.opacity = "1";
      blob.style.height = `${el.offsetHeight}px`;
      blob.style.transform = `translateY(${el.offsetTop}px)`;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [target]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] shrink-0 items-center px-5">
        <Link href="/" className="group flex items-center gap-2.5 rounded-[12px]" aria-label="Fulfil home" onClick={onNavigate}>
          <span className="grid size-9 place-items-center rounded-[12px] bg-[linear-gradient(145deg,rgba(207,255,138,.2),rgba(207,255,138,.04))] text-lime shadow-[inset_0_0_0_1px_rgba(207,255,138,.28)] transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-[10deg] group-hover:scale-105">
            <Mark className="size-[20px]" />
          </span>
          <span className="font-display text-[18px] font-medium tracking-[-0.02em]">Fulfil</span>
        </Link>
      </div>

      <nav ref={navRef} aria-label="App" className="relative flex-1 overflow-y-auto px-3 pb-5 pt-2" onPointerLeave={() => setHovered(null)}>
        <span
          ref={blobRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 right-3 top-0 rounded-[16px] bg-[linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.035))] opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_6px_18px_rgba(0,0,0,.25)] transition-[transform,height,opacity] duration-500 ease-[var(--ease-soft)]"
        />
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-1.5 px-3 font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">{group.label}</p>
            <ul className="grid gap-0.5">
              {group.items.map((item) => (
                <li key={item.href}>
                  <SidebarLink
                    item={item}
                    active={active?.href === item.href}
                    mounted={mounted}
                    onNavigate={onNavigate}
                    onHover={() => setHovered(item.href)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 p-3">
        {mounted ? <AccountBlock onNavigate={onNavigate} /> : <Skeleton className="h-16 rounded-[18px]" />}
      </div>
    </div>
  );
}

function SidebarLink({
  item,
  active,
  mounted,
  onNavigate,
  onHover,
}: {
  item: NavItem;
  active: boolean;
  mounted: boolean;
  onNavigate?: () => void;
  onHover: () => void;
}) {
  return (
    <Link
      href={item.href}
      data-href={item.href}
      onClick={onNavigate}
      onPointerEnter={onHover}
      onFocus={onHover}
      aria-current={active ? "page" : undefined}
      className="group relative z-10 flex items-center gap-3 rounded-[16px] px-2.5 py-2 outline-none focus-visible:ring-2 focus-visible:ring-lime/60"
    >
      {active && <span aria-hidden="true" className="absolute -left-3 top-3 bottom-3 w-[3px] rounded-r-full bg-lime shadow-[0_0_10px_rgba(207,255,138,.7)]" />}
      <span
        className={cx(
          "grid size-9 shrink-0 place-items-center rounded-[12px] transition-[background,color,transform,box-shadow] duration-500 ease-[var(--ease-spring)]",
          active
            ? "bg-lime text-[#0b0b0b] shadow-[0_6px_16px_rgba(207,255,138,.25)]"
            : "bg-white/[.04] text-white/55 shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)] group-hover:-rotate-6 group-hover:scale-105 group-hover:bg-lime/15 group-hover:text-lime",
        )}
      >
        <Icon name={item.icon} className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx("block truncate text-[13.5px] transition-colors", active ? "font-medium text-white" : "text-white/75 group-hover:text-white")}>
          {item.label}
        </span>
        <span className="block truncate text-[11.5px] text-white/35 transition-colors group-hover:text-white/50">{item.hint}</span>
      </span>
      {mounted && item.href === "/app/operator" ? (
        <OperatorBadge />
      ) : (
        <Icon
          name="chevronRight"
          strokeWidth={2}
          className="size-4 shrink-0 -translate-x-1 text-lime opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100"
        />
      )}
    </Link>
  );
}

/** Number of payouts the operator is working on, shown next to "Operator". */
function OperatorBadge() {
  const { address } = useAccount();
  const jobs = useIntents({ operator: address, state: ["Matched", "ProofSubmitted"] }, { enabled: !!address });
  const n = jobs.data?.length ?? 0;
  if (!n) return <span className="size-4" />;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1.5 font-mono text-[10px] font-semibold text-[#0b0b0b]" aria-label={`${n} active payouts`}>
      {n}
    </span>
  );
}

function AccountBlock({ onNavigate }: { onNavigate?: () => void }) {
  const { address, isConnected } = useAccount();
  const [role] = useRole(address);
  if (!isConnected || !address) {
    return (
      <div className="flex items-center gap-3 rounded-[18px] bg-white/[.025] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]">
        <span className="grid size-9 place-items-center rounded-full bg-white/[.06] text-white/45">
          <Icon name="wallet" className="size-4" />
        </span>
        <span className="text-[12.5px] leading-snug text-white/45">Wallet not connected</span>
      </div>
    );
  }
  return (
    <Link
      href="/app/settings"
      onClick={onNavigate}
      className="group flex items-center gap-3 rounded-[18px] bg-white/[.025] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)] transition-[background,box-shadow] duration-300 hover:bg-white/[.045] hover:shadow-[inset_0_0_0_1px_rgba(207,255,138,.25)]"
      title="Your role and settings"
    >
      <AddressAvatar address={address} className="size-9 transition-transform duration-500 ease-[var(--ease-spring)] group-hover:scale-110" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[12.5px] text-white">{shortHex(address)}</span>
        <span className="mt-0.5 inline-flex items-center gap-1.5 text-[11.5px] text-white/45">
          <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" />
          {roleLabel(role)}
        </span>
      </span>
      <Icon name="settings" className="size-4 text-white/35 transition-[color,transform] duration-500 group-hover:rotate-90 group-hover:text-lime" />
    </Link>
  );
}

const roleLabel = (role: Role | null) => (role === "operator" ? "Operator" : role === "payer" ? "Sending money" : "Choose a role");

/* ================================================================
   Mobile drawer
   ================================================================ */

function MobileDrawer({ open, onClose, mounted }: { open: boolean; onClose: () => void; mounted: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div className={cx("fixed inset-0 z-50 lg:hidden", !open && "pointer-events-none")} inert={!open} aria-hidden={!open}>
      <button
        type="button"
        aria-label="Close menu"
        tabIndex={-1}
        onClick={onClose}
        className={cx("absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-500", open ? "opacity-100" : "opacity-0")}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={cx(
          a.sidebar,
          "absolute inset-y-0 left-0 w-[290px] max-w-[86vw] shadow-[20px_0_60px_rgba(0,0,0,.5)] transition-transform duration-500 ease-[var(--ease-soft)]",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute right-3 top-4 z-20 grid size-9 place-items-center rounded-[11px] text-white/55 transition hover:rotate-90 hover:bg-white/[.06] hover:text-white"
        >
          <Icon name="close" className="size-[18px]" />
        </button>
        <Suspense fallback={<SidebarContent pathname={null} mounted={false} />}>
          <SidebarWithPath mounted={mounted} onNavigate={onClose} />
        </Suspense>
      </div>
    </div>
  );
}

/* ================================================================
   Top bar
   ================================================================ */

function TopBar({ mounted, onMenu }: { mounted: boolean; onMenu: () => void }) {
  const barRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);

  // compact + more solid once scrolled, with a thin progress line (like the landing header)
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y = window.scrollY;
      barRef.current?.setAttribute("data-scrolled", String(y > 8));
      if (lineRef.current) lineRef.current.style.transform = `scaleX(${Math.min(1, y / max)})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-5 lg:px-8">
      <div
        ref={barRef}
        className={cx(
          a.glass,
          "group/bar mx-auto flex h-[60px] w-full max-w-[1220px] items-center gap-3 rounded-[20px] pl-3 pr-2.5 transition-[height] duration-500 ease-[var(--ease-soft)] data-[scrolled=true]:h-[54px]",
        )}
      >
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open menu"
          className="grid size-10 place-items-center rounded-[12px] text-white/70 transition hover:bg-white/[.06] hover:text-white lg:hidden"
        >
          <Icon name="menu" className="size-[18px]" />
        </button>
        <Link href="/" className="group flex items-center lg:hidden" aria-label="Fulfil home">
          <span className="grid size-8 place-items-center rounded-[10px] bg-lime/[.12] text-lime shadow-[inset_0_0_0_1px_rgba(207,255,138,.25)] transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-[10deg]">
            <Mark className="size-[18px]" />
          </span>
        </Link>
        <Suspense fallback={<Breadcrumb pathname={null} />}>
          <BreadcrumbWithPath />
        </Suspense>
        <div className="ml-auto flex items-center gap-2">
          {mounted ? (
            <>
              <BalancePill />
              <WalletButton />
            </>
          ) : (
            <Skeleton className="h-10 w-40 rounded-[12px]" />
          )}
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-5 bottom-0 h-[2px] overflow-hidden rounded-full">
          <span ref={lineRef} className="block h-full origin-left scale-x-0 bg-[linear-gradient(90deg,transparent,#cfff8a_30%,#f8d35b_70%,#ff7a1f)]" />
        </span>
      </div>
    </header>
  );
}

function BreadcrumbWithPath() {
  return <Breadcrumb pathname={usePathname()} />;
}

function Breadcrumb({ pathname }: { pathname: string | null }) {
  const item = activeItem(pathname);
  const isPayment = !!pathname?.startsWith("/app/intents/");
  const crumb = (text: string, href?: string) =>
    href ? (
      <Link href={href} className="rounded-[8px] px-1.5 py-1 text-white/45 transition-colors hover:bg-white/[.05] hover:text-white">
        {text}
      </Link>
    ) : (
      <span className="truncate px-1.5 text-white">{text}</span>
    );
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-0.5 text-[13.5px] sm:flex">
      {crumb("Fulfil", "/")}
      {pathname !== null && <Icon name="chevronRight" className="size-3.5 shrink-0 text-white/25" strokeWidth={2} />}
      {pathname === null ? null : isPayment ? (
        <>
          {crumb("Home", "/app")}
          <Icon name="chevronRight" className="size-3.5 shrink-0 text-white/25" strokeWidth={2} />
          {crumb("Payment")}
        </>
      ) : (
        crumb(item?.label ?? "Home")
      )}
    </nav>
  );
}

function BalancePill() {
  const { isConnected } = useAccount();
  const { usdc, isLoading, isError } = useWalletBalances();
  if (!isConnected) return null;
  return (
    <Link
      href="/app"
      className="group hidden h-10 items-center gap-2.5 rounded-[12px] bg-white/[.035] pl-2 pr-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)] transition-[background,box-shadow] duration-300 hover:bg-white/[.06] hover:shadow-[inset_0_0_0_1px_rgba(207,255,138,.3)] sm:flex"
      aria-label="Your USDC balance"
    >
      <span className="grid size-6 place-items-center rounded-[8px] bg-lime text-[#0b0b0b] transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-12 group-hover:scale-110">
        <Icon name="coin" className="size-3.5" strokeWidth={2} />
      </span>
      {isLoading ? (
        <Skeleton className="h-4 w-16" />
      ) : (
        <span className="font-mono text-[12.5px] text-white">{isError || usdc === undefined ? "—" : formatUsdc(usdc, { maxDecimals: 2 })}</span>
      )}
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">{USDC.symbol}</span>
    </Link>
  );
}

/* ================================================================
   Connect + role
   ================================================================ */

function ConnectCard() {
  return (
    <div className="grid min-h-[calc(100vh-260px)] place-items-center py-4">
      <Card className="relative grid w-full max-w-[880px] animate-rise overflow-hidden md:grid-cols-[1.1fr_.9fr]">
        <div className="relative z-10 flex flex-col gap-6 p-8 sm:p-10">
          <Kicker>Get started</Kicker>
          <div>
            <h1 className="font-display text-[clamp(26px,3vw,38px)] font-normal leading-[1.1] tracking-[-0.035em]">Connect your wallet</h1>
            <p className="mt-4 max-w-[400px] text-[15px] font-light leading-[1.7] text-white/60">
              Your wallet is your account. No sign-up, no password and no email needed.
            </p>
          </div>
          <ul className="grid gap-2.5 text-[13.5px] text-white/75">
            {["See your USDC balance", "Send money to a Nigerian bank account", "Everything is on a test network, so no real money moves"].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="grid size-5 place-items-center rounded-full bg-lime/15 text-lime">
                  <Icon name="check" className="size-3" strokeWidth={2.6} />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <div>
            <ConnectButton size="lg" />
          </div>
        </div>
        <div className="relative hidden min-h-[360px] items-center justify-center overflow-hidden bg-[radial-gradient(70%_70%_at_50%_45%,rgba(207,255,138,.12),transparent_70%)] md:flex">
          <div className="absolute size-[320px] rounded-full [background:conic-gradient(from_200deg,#ff3b1f,#ff7a1f_60deg,#f8d35b_120deg,#cfff8a_200deg,#8bcc4f_250deg,#ff3b1f_360deg)] [mask:radial-gradient(farthest-side,transparent_calc(100%-12px),#000_calc(100%-11px))]" />
          <div className={cx(a.float, "relative size-0")}>
            <Coin name="connect" size={210} depth={38} warm initial={[52, -30, -26]} />
          </div>
        </div>
      </Card>
    </div>
  );
}

function RoleChooser({ onChoose }: { onChoose: (role: Role) => void }) {
  const options: { role: Role; title: string; body: string; icon: IconName; tile: string }[] = [
    {
      role: "payer",
      title: "I want to send money",
      body: "Pay someone’s bank account in naira. Your money is held safely until we have proof they got paid.",
      icon: "send",
      tile: "bg-lime text-[#0b0b0b]",
    },
    {
      role: "operator",
      title: "I want to be an operator",
      body: "Deliver naira payouts for other people and earn a fee each time. You put down a deposit to get started.",
      icon: "userCheck",
      tile: "bg-yellow text-[#0b0b0b]",
    },
  ];
  return (
    <div className="mx-auto flex max-w-[820px] animate-rise flex-col gap-8 py-6">
      <div className="text-center">
        <Kicker>Welcome</Kicker>
        <h1 className="mt-3 font-display text-[clamp(24px,2.6vw,34px)] font-normal tracking-[-0.03em]">What would you like to do?</h1>
        <p className="mx-auto mt-3 max-w-[460px] text-[14px] text-white/55">
          This just decides what you see first. You can do both, and change it any time in Settings.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o.role}
            type="button"
            onClick={() => onChoose(o.role)}
            className="group flex flex-col gap-8 rounded-[24px] bg-white/[.025] p-6 text-left shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] transition-[background,box-shadow,translate] duration-500 ease-[var(--ease-soft)] hover:-translate-y-1 hover:bg-white/[.045] hover:shadow-[inset_0_0_0_1px_rgba(207,255,138,.35),0_24px_50px_-24px_rgba(0,0,0,.7)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"
          >
            <span className="flex items-center justify-between">
              <span className={cx("grid size-12 place-items-center rounded-[15px] transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-[8deg] group-hover:scale-105", o.tile)}>
                <Icon name={o.icon} className="size-[22px]" />
              </span>
              <Icon name="arrowRight" className="size-5 -translate-x-1 text-lime opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
            </span>
            <span>
              <span className="block font-display text-[19px] tracking-[-0.025em]">{o.title}</span>
              <span className="mt-2.5 block text-[13.5px] leading-[1.65] text-white/55">{o.body}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================================================================
   Misc
   ================================================================ */

function Footer() {
  return (
    <footer className="px-4 pb-5 sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 border-t border-white/[.06] pt-4 text-[12px] text-white/45">
        <p className="flex items-center gap-2">
          <Icon name="shieldCheck" className="size-3.5 shrink-0 text-lime/80" />
          Test network only. USDC is a test token, bank payouts are simulated, and the contracts haven’t been audited.
        </p>
        <div className="flex items-center gap-4">
          <Link href="/" className="transition-colors hover:text-lime">
            Home page
          </Link>
          <a href="https://explorer-test.qday.info" target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1 transition-colors hover:text-lime">
            Block explorer <Icon name="arrowUpRight" className="size-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
