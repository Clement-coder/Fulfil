"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Address, Hex } from "viem";
import { SIDEBAR_KEY } from "./sidebar-state";
import { parse, stringify } from "./storage";

/**
 * Tiny localStorage-backed stores for UI-only preferences (role, approved recipients).
 * Same-tab writes notify through a custom event; other tabs through `storage`.
 */
const EVENT = "fulfil:local-store";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function writeKey(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  window.dispatchEvent(new Event(EVENT));
}

/* ---------- role ---------- */

export type Role = "payer" | "operator";
const roleKey = (address: Address) => `fulfil.role.${address.toLowerCase()}`;

export function useRole(address: Address | undefined): [Role | null, (role: Role) => void] {
  const role = useSyncExternalStore(
    subscribe,
    () => (address ? (localStorage.getItem(roleKey(address)) as Role | null) : null),
    () => null,
  );
  const setRole = useCallback((r: Role) => address && writeKey(roleKey(address), r), [address]);
  return [role, setRole];
}

/* ---------- approved recipients ---------- */

export interface ApprovedRecipient {
  id: string;
  label: string;
  bankName: string;
  /** "•••• 4821": never the full account number. */
  mask: string;
  salt: Hex;
  beneficiaryHash: Hex;
  createdAt: number;
}

const recipientsKey = (owner: Address) => `fulfil.recipients.${owner.toLowerCase()}`;
const EMPTY: ApprovedRecipient[] = [];
const cache = new Map<string, { raw: string | null; value: ApprovedRecipient[] }>();

function readRecipients(owner: Address): ApprovedRecipient[] {
  const key = recipientsKey(owner);
  const raw = localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value; // stable snapshot for useSyncExternalStore
  const value = raw ? parse<ApprovedRecipient[]>(raw) : EMPTY;
  cache.set(key, { raw, value });
  return value;
}

export function useApprovedRecipients(owner: Address | undefined) {
  const recipients = useSyncExternalStore(
    subscribe,
    () => (owner ? readRecipients(owner) : EMPTY),
    () => EMPTY,
  );
  const add = useCallback(
    (r: ApprovedRecipient) => owner && writeKey(recipientsKey(owner), stringify([r, ...readRecipients(owner)])),
    [owner],
  );
  const remove = useCallback(
    (id: string) => owner && writeKey(recipientsKey(owner), stringify(readRecipients(owner).filter((r) => r.id !== id))),
    [owner],
  );
  return { recipients, add, remove };
}

/* ---------- sidebar ---------- */

/** Whether the desktop sidebar is collapsed to icons (remembered on this device). */
export function useSidebarCollapsed(): [boolean, (collapsed: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, () => localStorage.getItem(SIDEBAR_KEY) === "collapsed", () => false);
  const setCollapsed = useCallback((next: boolean) => {
    if (next) document.documentElement.dataset.sidebar = "collapsed";
    else delete document.documentElement.dataset.sidebar;
    writeKey(SIDEBAR_KEY, next ? "collapsed" : null);
  }, []);
  return [collapsed, setCollapsed];
}
