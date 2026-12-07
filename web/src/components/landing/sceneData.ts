/**
 * Geometry and data for the landing page's 3D scene. Shared by the server-rendered
 * markup (Scene.tsx) and the client animation loop (LandingMotion.tsx).
 * Everything here is deterministic so server and client render identical HTML.
 */

export const RING = {
  low: { r: 500, h: 190, n: 16, y: 0 },
  high: { r: 285, h: 130, n: 12, y: -190 },
} as const;

export const TILT_RAD = (21 * Math.PI) / 180;

export type IconName = "bank" | "phone" | "shield" | "receipt" | "bolt" | "lock" | "globe";

export type RingItem =
  | { kind: "currency"; symbol: string; code: string; size: number }
  | { kind: "icon"; icon: IconName; square?: boolean };

const cur = (symbol: string, code: string, size: number): RingItem => ({ kind: "currency", symbol, code, size });
const ico = (icon: IconName, square = false): RingItem => ({ kind: "icon", icon, square });

export const LOW_ITEMS: RingItem[] = [
  cur("₦", "NGN", 44), ico("bank"), cur("KSh", "KES", 32), ico("receipt", true),
  cur("₵", "GHS", 44), ico("shield"), cur("€", "EUR", 44), ico("phone", true),
  cur("₱", "PHP", 44), ico("bolt"), cur("$", "tUSD8", 44), ico("globe", true),
  cur("₦", "NGN", 44), ico("lock"), cur("€", "EUR", 44), ico("receipt"),
];

export const HIGH_ITEMS: RingItem[] = [
  cur("$", "tUSD8", 36), ico("shield"), cur("₦", "NGN", 36), ico("receipt"),
  cur("€", "EUR", 36), ico("bank", true), cur("₵", "GHS", 36), ico("phone"),
  cur("₱", "PHP", 36), ico("bolt"), cur("KSh", "KES", 26), ico("lock", true),
];

export type BitKind = "y" | "r" | "g" | "noise";
/** Floating particles: position relative to the scene centre, size, colour and parallax factor. */
export const BITS: { x: number; y: number; w: number; h: number; kind: BitKind; par: number }[] = [
  { x: -78, y: 130, w: 14, h: 16, kind: "y", par: 1.1 },
  { x: 24, y: 330, w: 18, h: 12, kind: "r", par: 1.3 },
  { x: -610, y: 120, w: 18, h: 24, kind: "noise", par: 0.8 },
  { x: 560, y: -40, w: 26, h: 70, kind: "g", par: 0.6 },
  { x: -420, y: 300, w: 34, h: 22, kind: "g", par: 0.7 },
  { x: -250, y: 260, w: 3, h: 44, kind: "g", par: 1.0 },
  { x: 610, y: 330, w: 8, h: 80, kind: "noise", par: 0.9 },
];

export const DOTS: [number, number][] = [
  [-420, 60], [380, 120], [150, 260], [-180, 230], [300, -20],
];

/** Small seeded PRNG (mulberry32) so "random" streaks are identical on server and client. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = seeded(0xf11f11);
export const STREAKS = Array.from({ length: 16 }, () => ({
  left: 20 + rand() * 200,
  delay: -rand() * 2.6,
  duration: 2 + rand() * 1.8,
  opacity: 0.4 + rand() * 0.6,
}));

export const round = (v: number) => Math.round(v * 100) / 100;

/** CSS transform for a coin pose, shared by the initial render and the animation loop. */
export const coinTransform = (rx: number, ry: number, rz: number, extra = "") =>
  `${extra} rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg)`.trim();
