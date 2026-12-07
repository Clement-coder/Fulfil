import type { CSSProperties, ReactNode } from "react";
import s from "./landing.module.css";
import { cx, vars } from "./ui";
import {
  BITS,
  DOTS,
  HIGH_ITEMS,
  LOW_ITEMS,
  RING,
  STREAKS,
  coinTransform,
  round,
  type BitKind,
  type IconName,
  type RingItem,
} from "./sceneData";

/* ---------- Fulfil mark sprite + shared gradients ---------- */

export function MarkSprite() {
  return (
    <svg className={s.sprite} width="0" height="0" aria-hidden="true">
      <defs>
        <symbol id="fl-mark" viewBox="0 0 32 32">
          <rect x="2.5" y="2.5" width="27" height="27" rx="7.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
          <path d="M10.5 23V9.5h11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.5 16h6.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M17.5 21.6l2.2 2.2 4.4-4.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </symbol>
        <linearGradient id="fl-metal" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="30" y2="30">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#bdbdbd" />
          <stop offset=".7" stopColor="#6e6e6e" />
          <stop offset="1" stopColor="#e6e6e6" />
        </linearGradient>
        <linearGradient id="fl-metal-warm" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="30" y2="30">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".5" stopColor="#cfcfcf" />
          <stop offset=".8" stopColor="#ff7a1f" />
          <stop offset="1" stopColor="#f8d35b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* ---------- 3D coin (stacked discs) ---------- */

function CoinMark({ gradient }: { gradient: string }) {
  const stroke = `url(#${gradient})`;
  return (
    <svg viewBox="0 0 32 32">
      <rect x="2.5" y="2.5" width="27" height="27" rx="7.5" fill="none" stroke={stroke} strokeWidth="2.4" />
      <path d="M10.5 23V9.5h11" fill="none" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10.5 16h6.5" fill="none" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M17.5 21.6l2.2 2.2 4.4-4.6" fill="none" stroke="#cfff8a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Coin({
  name,
  size,
  depth = size * 0.14,
  warm = false,
  twoSided = true,
  liteEdges = 8,
  initial,
}: {
  /** Looked up by the animation loop via `data-coin`. */
  name: string;
  size: number;
  depth?: number;
  warm?: boolean;
  /** Render the back face. Coins that never turn around skip it (one less GPU layer). */
  twoSided?: boolean;
  /** Edge layers kept on phones and tablets (`data-lite`); every edge layer is a GPU layer. */
  liteEdges?: number;
  /** Pose before the animation loop takes over: [rotateX, rotateY, rotateZ]. */
  initial: [number, number, number];
}) {
  const n = Math.max(10, Math.round(depth / 1.6));
  const lite = new Set(Array.from({ length: liteEdges }, (_, k) => Math.round((k * (n - 1)) / (liteEdges - 1))));
  const gradient = warm ? "fl-metal-warm" : "fl-metal";
  return (
    <div
      className={s.coin}
      data-coin={name}
      style={{ width: size, height: size, left: -size / 2, top: -size / 2, transform: coinTransform(...initial) }}
    >
      {Array.from({ length: n }, (_, i) => {
        const z = -depth / 2 + (depth * i) / (n - 1);
        return (
          <div
            key={i}
            className={cx(s.disc, s.edge, i % 3 === 0 && s.shade)}
            data-lite={lite.has(i) ? "" : undefined}
            style={{ transform: `translateZ(${z.toFixed(2)}px)` }}
          />
        );
      })}
      <div className={cx(s.disc, s.coinFace)} style={{ transform: `translateZ(${(depth / 2 + 0.6).toFixed(2)}px)` }}>
        <CoinMark gradient={gradient} />
        <div className={s.sheen} />
      </div>
      {twoSided && (
        <div
          className={cx(s.disc, s.coinFace)}
          style={{ transform: `translateZ(${(-depth / 2 - 0.6).toFixed(2)}px) rotateY(180deg)` }}
        >
          <CoinMark gradient={gradient} />
        </div>
      )}
    </div>
  );
}

/* ---------- ring scene ---------- */

const ICONS: Record<IconName, ReactNode> = {
  bank: <path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18" />,
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.2" />
      <path d="M11 18.5h2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2v-19Z" />
      <path d="M9 7.5h6M9 11h6M9 14.5h4" />
    </>
  ),
  bolt: <path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12l1-8Z" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" />
    </>
  ),
};

function Badge({ item, panelHeight }: { item: RingItem; panelHeight: number }) {
  if (item.kind === "icon") {
    return (
      <div className={cx(s.badge, item.square && s.sq)}>
        <svg viewBox="0 0 24 24">{ICONS[item.icon]}</svg>
      </div>
    );
  }
  return (
    <div className={s.badge} style={vars({ "--fs": `${round((item.size * panelHeight) / 200)}px` })}>
      <b>{item.symbol}</b>
      <small>{item.code}</small>
    </div>
  );
}

function Ring({
  name,
  ring,
  items,
  initialSpin,
}: {
  name: string;
  ring: { r: number; h: number; n: number; y: number };
  items: RingItem[];
  initialSpin: number;
}) {
  const { r, h, n, y } = ring;
  const w = round(2 * r * Math.tan(Math.PI / n) + 1.5);
  return (
    <div className={s.spin} data-fx={name} style={{ transform: `rotateY(${initialSpin}deg)` }}>
      {items.slice(0, n).map((item, i) => {
        const angle = round((360 / n) * i);
        return (
          <div
            key={i}
            className={s.panel}
            data-angle={angle}
            style={{ width: w, height: h, left: round(-w / 2), top: y - h / 2, transform: `rotateY(${angle}deg) translateZ(${r}px)` }}
          >
            <div className={cx(s.face, s.out)} data-out="">
              <Badge item={item} panelHeight={h} />
            </div>
            <div className={cx(s.face, s.inner)} data-inner="" />
          </div>
        );
      })}
    </div>
  );
}

/** A disc lying flat in a ring's plane (base, lids, rims). */
function flat(r: number, y: number, extra = 0): CSSProperties {
  const d = 2 * r + extra;
  return { width: d, height: d, left: -d / 2, top: y - d / 2, transform: "rotateX(90deg)" };
}

/**
 * One depth group of the ring scene. Every group gets the same position, scale and tilt (the
 * animation loop moves all of them together), so together they draw one scene.
 */
function RingGroup({ children }: { children: ReactNode }) {
  return (
    <div className={cx(s.layer, s.ringWrap)} data-fx="ringLayer">
      <div className={s.ringScale} data-fx="ringScale">
        <div className={s.tilt}>{children}</div>
      </div>
    </div>
  );
}

/**
 * The scene is drawn as separate groups, back to front, instead of one 3D group. The big flat
 * discs (base, lids, rims) cut through the panels' planes, so in one group the browser had to
 * split and re-sort them against every panel on every frame: slow on phones, and flickering in
 * Safari, which sorts whole layers. Back to front works because the groups don't overlap on
 * screen in any other order: the upper ring stands above the lower ring's top.
 */
export function RingScene() {
  const { low, high } = RING;
  const lowTop = -low.h / 2;
  const highTop = high.y - high.h / 2;
  return (
    <>
      {/* under everything: the shadow the ring stands on */}
      <RingGroup>
        <div className={s.base} style={flat(low.r, low.h / 2, 30)} />
        <div className={s.baseEdge} style={flat(low.r, low.h / 2, 60)} />
      </RingGroup>
      <RingGroup>
        <Ring name="spinLow" ring={low} items={LOW_ITEMS} initialSpin={0} />
      </RingGroup>
      {/* top of the lower ring; rims sit outside the spinning groups so their lighting stays put */}
      <RingGroup>
        <div className={s.lid} style={flat(low.r, lowTop, -4)} />
        <div className={s.rim} style={{ ...flat(low.r, lowTop, 2), ...vars({ "--bw": "12px" }) }} />
      </RingGroup>
      <RingGroup>
        <div className={s.coreGlow} data-fx="coreGlow" />
        <div className={s.streaks} data-fx="streaks">
          {STREAKS.map((st, i) => (
            <i
              key={i}
              style={{
                left: round(st.left),
                animationDelay: `${round(st.delay)}s`,
                animationDuration: `${round(st.duration)}s`,
                opacity: round(st.opacity),
              }}
            />
          ))}
        </div>
        <Ring name="spinHigh" ring={high} items={HIGH_ITEMS} initialSpin={18} />
      </RingGroup>
      <RingGroup>
        <div className={s.lid} style={flat(high.r, highTop, -4)} />
        <div className={s.rim} style={{ ...flat(high.r, highTop, 2), ...vars({ "--bw": "10px" }) }} />
      </RingGroup>
    </>
  );
}

const BIT_CLASS: Record<BitKind, string> = { y: s.bitY, r: s.bitR, g: s.bitG, noise: s.bitNoise };

export function FloatingBits() {
  return (
    <div className={s.layer}>
      {BITS.map((b, i) => (
        <div
          key={i}
          className={cx(s.bit, BIT_CLASS[b.kind])}
          data-bit=""
          data-par={b.par}
          style={{ width: b.w, height: b.h, left: b.x - b.w / 2, top: b.y - b.h / 2 }}
        />
      ))}
      {DOTS.map(([x, y], i) => (
        <span key={i} className={s.dot} style={{ left: x, top: y }} />
      ))}
    </div>
  );
}

export function Floor() {
  const rays = Array.from({ length: 29 }, (_, k) => k - 14);
  const rows = Array.from({ length: 6 }, (_, k) => round(Math.pow((k + 1) / 7, 1.8) * 600));
  return (
    <svg className={s.floor} data-fx="floor" viewBox="0 0 2400 600" preserveAspectRatio="none" aria-hidden="true">
      {rays.map((i) => (
        <line
          key={`r${i}`}
          x1="1200"
          y1="0"
          x2={1200 + i * 190}
          y2="600"
          stroke={`rgba(207,255,138,${i % 4 === 0 ? 0.35 : 0.12})`}
          strokeWidth="1"
        />
      ))}
      {rows.map((y) => (
        <line key={`h${y}`} x1="0" y1={y} x2="2400" y2={y} stroke="rgba(255,255,255,.07)" />
      ))}
    </svg>
  );
}

export function Circuit() {
  return (
    <svg className={s.circuit} data-fx="circuit" width="360" height="300" viewBox="0 0 360 300" aria-hidden="true">
      <path d="M180 0V300" />
      <path d="M150 10c-40 30-70 60-70 120v170" />
      <path d="M210 10c40 30 70 60 70 120v170" />
      <path d="M140 0c-90 20-120 70-120 150" />
      <path d="M220 0c90 20 120 70 120 150" />
      <path d="M165 30v60c0 20-20 25-20 45v165" />
      <path d="M195 30v60c0 20 20 25 20 45v165" />
      <path className={s.flow} d="M180 0V300" />
      <path className={s.flow} style={{ animationDelay: "-1.1s" }} d="M150 10c-40 30-70 60-70 120v170" />
      <path className={s.flow} style={{ animationDelay: "-2s" }} d="M210 10c40 30 70 60 70 120v170" />
      <circle cx="80" cy="150" r="4" />
      <circle cx="280" cy="150" r="4" />
      <circle cx="20" cy="150" r="3.5" />
      <circle cx="340" cy="150" r="3.5" />
      <circle cx="145" cy="200" r="3.5" />
      <circle cx="215" cy="230" r="3.5" />
      <circle cx="180" cy="260" r="4" />
    </svg>
  );
}
