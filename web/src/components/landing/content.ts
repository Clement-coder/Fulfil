/**
 * Copy and navigation for the landing page. Protocol claims here match what
 * contracts/src/FulfilEscrow.sol actually enforces; keep them in step.
 */
import type { IconName } from "../icons";

export const LINKS = {
  challenge: "https://qday.io/builder-challenge",
  email: "hello@fulfil.app",
} as const;

/* ---------- navigation ---------- */

export type MenuLink = {
  label: string;
  description: string;
  href: string;
  icon: IconName;
  external?: boolean;
};

export type NavEntry =
  | { kind: "link"; label: string; href: string }
  | { kind: "menu"; id: string; label: string; links: MenuLink[]; featured?: boolean };

export const NAV: NavEntry[] = [
  {
    kind: "menu",
    id: "product",
    label: "Product",
    featured: true,
    links: [
      { label: "Features", description: "Escrow, receipts, bonds and AI mandates", href: "#features", icon: "grid" },
      { label: "Security", description: "Guarantees the contract enforces", href: "#security", icon: "shieldCheck" },
    ],
  },
  { kind: "link", label: "How it works", href: "#how" },
  { kind: "link", label: "Corridors", href: "#corridors" },
  {
    kind: "menu",
    id: "company",
    label: "Company",
    links: [
      { label: "About", description: "Why payouts should be provable", href: "#about", icon: "sparkle" },
      { label: "FAQ", description: "Testnet, refunds, privacy and more", href: "#faq", icon: "question" },
      { label: "Contact", description: "Join the testnet or say hello", href: "#contact", icon: "mail" },
    ],
  },
];

/** Section ids in page order, watched by the header's scroll spy. */
export const SECTION_IDS = ["about", "features", "how", "corridors", "security", "faq", "contact"] as const;

/* ---------- marquee ---------- */

export const MARQUEE = [
  "₦ NGN · live on testnet",
  "EIP-712 receipts",
  "KSh KES · planned",
  "Bonded operators",
  "₵ GHS · planned",
  "tUSD8 escrow",
  "€ EUR · planned",
  "Mandate-bound AI",
  "₱ PHP · planned",
  "Salted beneficiary hashes",
];

/* ---------- about ---------- */

/** Statement for the scroll-lit About paragraph; `true` marks accent words. */
export const ABOUT_STATEMENT: [string, boolean?][] = [
  ["Cross-border payouts still run on trust and screenshots. Fulfil swaps both for an"],
  ["escrow contract:", true],
  ["stablecoins stay locked until a bonded operator proves the local-currency payout with a"],
  ["signed receipt,", true],
  ["and the contract checks that receipt before a single token moves."],
];

export const ABOUT_FACTS = [
  { label: "Network", value: "QDay Aevum", note: "Testnet" },
  { label: "Settlement asset", value: "tUSD8", note: "Test stablecoin" },
  { label: "Proof of payout", value: "EIP-712", note: "Attester-signed receipts" },
  { label: "First corridor", value: "NGN", note: "Simulated bank rail" },
];

/* ---------- features ---------- */

export type Feature = {
  id: string;
  tag: string;
  icon: IconName;
  title: string;
  body: string;
  points?: string[];
};

export const FEATURES: Feature[] = [
  {
    id: "escrow",
    tag: "Escrow",
    icon: "vault",
    title: "Escrow-first settlement",
    body: "Every payout starts as an intent. The payer’s tUSD8 is locked in the FulfilEscrow contract, and nobody, operator included, can move it outside the contract’s rules.",
    points: ["Locked when the intent is funded", "Refundable once the deadline passes", "Settles or refunds exactly once"],
  },
  {
    id: "verify",
    tag: "Verification",
    icon: "receiptCheck",
    title: "Verify before release",
    body: "Release needs an EIP-712 receipt signed by an authorized rail attester. It is bound to the intent’s payer, operator, amount and beneficiary hash, and each receipt works once.",
  },
  {
    id: "bonded",
    tag: "Operators",
    icon: "coinsShield",
    title: "Bonded operators",
    body: "Operators stake tUSD8. Each payout they accept reserves bond equal to its amount, so nobody can take on more than their collateral covers.",
  },
  {
    id: "ai",
    tag: "AI agents",
    icon: "chipSpark",
    title: "Mandate-bound AI",
    body: "An agent can read an invoice and prepare the payment, but only inside a mandate: a per-payment cap, a total budget and an expiry the payer can revoke.",
  },
  {
    id: "private",
    tag: "Privacy",
    icon: "eyeOff",
    title: "Private by design",
    body: "Account numbers and names never touch the chain. Intents carry only a salted beneficiary hash.",
  },
];

/* ---------- how it works ---------- */

export const STEPS: { icon: IconName; title: string; body: string; call: string }[] = [
  {
    icon: "lock",
    title: "Create & fund",
    body: "The payer, or an AI agent under a mandate, creates an intent with an amount, a deadline and a salted beneficiary hash, then locks tUSD8 in escrow.",
    call: "createIntent() → fundIntent()",
  },
  {
    icon: "userCheck",
    title: "Operator accepts",
    body: "A registered operator takes the payout. Bond equal to the amount is reserved from their stake until the intent settles or is refunded.",
    call: "acceptIntent()",
  },
  {
    icon: "sign",
    title: "Pay out & attest",
    body: "The operator sends local currency over the rail. The rail attester signs an EIP-712 receipt for that exact intent, and the contract verifies it.",
    call: "submitReceipt()",
  },
  {
    icon: "unlock",
    title: "Release or refund",
    body: "Once the challenge window passes, funds release to the operator. No receipt by the deadline means the payer gets refunded.",
    call: "releaseToOperator() · refundPayer()",
  },
];

/* ---------- corridors ---------- */

export const CORRIDORS = [
  { code: "NGN", symbol: "₦", region: "Nigeria", live: true, note: "Bank transfer, simulated on testnet" },
  { code: "KES", symbol: "KSh", region: "Kenya", live: false, note: "Planned as partners come online" },
  { code: "GHS", symbol: "₵", region: "Ghana", live: false, note: "Planned as partners come online" },
  { code: "EUR", symbol: "€", region: "Euro area", live: false, note: "Planned as partners come online" },
  { code: "PHP", symbol: "₱", region: "Philippines", live: false, note: "Planned as partners come online" },
];

export const RAILS: { icon: IconName; label: string; status: string; live: boolean }[] = [
  { icon: "bank", label: "Bank transfer", status: "Simulated on testnet", live: true },
  { icon: "phone", label: "Mobile money", status: "Planned", live: false },
  { icon: "cash", label: "Agent cash-out", status: "Planned", live: false },
];

/* ---------- security ---------- */

export const GUARANTEES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "lock",
    title: "Escrowed",
    body: "tUSD8 is locked in the FulfilEscrow contract when an intent is funded. Nobody, operator included, can move it outside the contract’s rules.",
  },
  {
    icon: "badgeCheck",
    title: "Verifiable",
    body: "Release needs a signed receipt bound to this exact intent. A wrong amount, wrong operator, another intent’s receipt or a replay all revert on-chain.",
  },
  {
    icon: "scale",
    title: "Accountable",
    body: "Operators can’t accept more than their free collateral covers. Deadlines, refunds, disputes and slashing keep every payout honest.",
  },
  {
    icon: "eyeOff",
    title: "Private",
    body: "Account numbers and names stay off-chain. Contracts and events only ever hold a salted beneficiary hash.",
  },
];

/* ---------- faq ---------- */

export const FAQ = [
  {
    q: "Is this real money?",
    a: "No. Fulfil runs on QDay Aevum Testnet: tUSD8 is a test token, bank rails are simulated and the contracts are unaudited. Don’t use real funds or real bank details.",
  },
  {
    q: "How does Fulfil know a payout happened?",
    a: "An authorized rail attester signs an EIP-712 receipt for that exact intent. The contract checks the signature against the intent’s payer, operator, amount and beneficiary hash, and rejects any receipt that has been used before.",
  },
  {
    q: "What if the operator never pays out?",
    a: "If the deadline passes without a receipt, the intent is refunded to the payer and the operator’s reserved bond is freed from that job. Misconduct can be penalized by slashing the operator’s stake.",
  },
  {
    q: "Can a payout be disputed?",
    a: "Yes. While a payout is accepted, the payer can flag it as disputed. Disputed funds can then only be released or refunded by the protocol owner.",
  },
  {
    q: "Do my bank details go on-chain?",
    a: "No. Account numbers and names stay off-chain. The contract only stores a salted beneficiary hash, so the payout can be matched without revealing who received it.",
  },
  {
    q: "Can an AI agent overspend?",
    a: "No. Agents act under a mandate with a per-payment cap, a total budget and an expiry. The contract enforces all three, and the payer can revoke the mandate at any time.",
  },
  {
    q: "Which corridors are supported?",
    a: "NGN is the first corridor, on a simulated bank rail for testnet. KES, GHS, EUR and PHP are planned and plug in as configuration as local partners come online.",
  },
];

/** Example route shown in the Corridors section (tUSD8 → NGN). */
export const ROUTE: { icon: IconName; title: string; sub: string; state: string }[] = [
  { icon: "coin", title: "Payer", sub: "Funds the intent in tUSD8", state: "Funded" },
  { icon: "vault", title: "FulfilEscrow", sub: "Holds funds on QDay Aevum", state: "Locked" },
  { icon: "userCheck", title: "Bonded operator", sub: "Pays out over the NGN rail", state: "Accepted" },
  { icon: "bank", title: "₦ Bank account", sub: "Beneficiary receives naira", state: "Paid out" },
];

export const CONTACTS: { icon: IconName; title: string; body: string; cta: string; href: string; external?: boolean }[] = [
  {
    icon: "mail",
    title: "Email us",
    body: "Questions, partnerships or a corridor you want next.",
    cta: LINKS.email,
    href: `mailto:${LINKS.email}`,
  },
  {
    icon: "userCheck",
    title: "Become an operator",
    body: "Register and stake in the testnet console to start fulfilling payouts.",
    cta: "Open the console",
    href: "/app",
  },
  {
    icon: "trophy",
    title: "Builders",
    body: "Fulfil is built for the QDay Aevum Builder Challenge.",
    cta: "View the challenge",
    href: LINKS.challenge,
    external: true,
  },
];
