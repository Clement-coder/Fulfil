import type { IconName } from "../icons";

/* App navigation model, shared by the sidebar, the mobile menu, the top bar and search. */

export interface NavItem {
  href: string;
  label: string;
  /** One plain-English line: shown in collapsed-sidebar tooltips and in search. */
  hint: string;
  icon: IconName;
  /** Extra words people might search for. */
  keywords?: string;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Payments",
    items: [
      { href: "/app", label: "Home", hint: "Your balance and payments", icon: "home", keywords: "dashboard overview balance" },
      { href: "/app/pay/person", label: "Send to a person", hint: "Friends, family, or sellers (NGN bank)", icon: "user", keywords: "friend family seller new transfer money" },
      { href: "/app/pay", label: "Send to bank account", hint: "Pay any bank account in naira", icon: "send", keywords: "new transfer money bank payment" },
      { href: "/app/pay/invoice", label: "Pay an invoice", hint: "AI reads it for you", icon: "chipSpark", keywords: "bill upload ai" },
    ],
  },
  {
    label: "Earn",
    items: [{ href: "/app/operator", label: "Operator", hint: "Deliver payouts, earn fees", icon: "userCheck", keywords: "jobs earn deposit stake" }],
  },
];

export const SETTINGS_ITEM: NavItem = {
  href: "/app/settings",
  label: "Settings",
  hint: "Role, AI limits, trusted people",
  icon: "settings",
  keywords: "preferences role recipients limits",
};

export const ALL_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];

/** The most specific nav entry for the current path (payment pages fall back to Home). */
export function activeItem(pathname: string | null): NavItem | null {
  if (!pathname) return null;
  const matches = ALL_ITEMS.filter((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));
  return matches.sort((x, y) => y.href.length - x.href.length)[0] ?? null;
}
