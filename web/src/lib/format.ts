import { TUSD8 } from "./chain";

const TEN = BigInt(10);

/** Groups the integer part with commas: 1234567 → "1,234,567". */
function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Formats a bigint amount in minor units. Never goes through floating point.
 * `minDecimals` pads, `maxDecimals` truncates (rounds toward zero).
 */
export function formatUnitsFixed(
  value: bigint,
  decimals: number,
  { minDecimals = 0, maxDecimals = decimals }: { minDecimals?: number; maxDecimals?: number } = {},
): string {
  const negative = value < BigInt(0);
  const abs = negative ? -value : value;
  const base = TEN ** BigInt(decimals);
  const intPart = (abs / base).toString();
  let frac = (abs % base).toString().padStart(decimals, "0").slice(0, maxDecimals);
  frac = frac.replace(/0+$/, "");
  if (frac.length < minDecimals) frac = frac.padEnd(minDecimals, "0");
  return `${negative ? "-" : ""}${group(intPart)}${frac ? `.${frac}` : ""}`;
}

/** tUSD8 (6 decimals) → "1,250.5" (2–6 decimals). */
export function formatTusd8(value: bigint, { symbol = false, maxDecimals = 6 } = {}): string {
  const s = formatUnitsFixed(value, TUSD8.decimals, { minDecimals: 2, maxDecimals });
  return symbol ? `${s} tUSD8` : s;
}

/** Kobo → "₦250,000.00". */
export function formatNgn(kobo: bigint, { symbol = true } = {}): string {
  const s = formatUnitsFixed(kobo, 2, { minDecimals: 2, maxDecimals: 2 });
  return symbol ? `₦${s}` : s;
}

/** Native tQDAY (18 decimals) with up to 4 decimals. */
export function formatGas(value: bigint): string {
  return formatUnitsFixed(value, 18, { minDecimals: 2, maxDecimals: 4 });
}

/** Account number → "•••• 4821". Never shows more than the last four digits. */
export function maskAccount(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, "");
  return `•••• ${digits.slice(-4).padStart(4, "•")}`;
}

/** 0x1234567890abcdef… → "0x1234…cdef". */
export function shortHex(hex: string, head = 6, tail = 4): string {
  if (hex.length <= head + tail + 1) return hex;
  return `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

/** Milliseconds remaining → "2h 14m", "4m 05s", "45s", or "Expired". */
export function formatTimeLeft(ms: number): string {
  if (ms <= 0) return "Expired";
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}

/** Minutes → "15 min", "1 h", "1 h 30 min", "3 days". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes % 1440 === 0) return `${minutes / 1440} ${minutes === 1440 ? "day" : "days"}`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function formatDateTime(ms: number): string {
  return dateTime.format(new Date(ms));
}

/** Lowercases, strips punctuation and collapses whitespace: "ADAEZE  Okafor." → "adaeze okafor". */
export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
