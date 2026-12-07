"use client";

import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import s from "./landing.module.css";
import { RING, TILT_RAD, coinTransform } from "./sceneData";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- navigation context (used by the client header) ---------- */

type LandingNav = {
  /** Smooth-scroll to an in-page hash such as "#features". */
  navigate: (hash: string) => void;
  /** Freeze page scrolling, e.g. while the mobile menu is open. */
  setScrollLocked: (locked: boolean) => void;
};

const NavContext = createContext<LandingNav>({ navigate: () => {}, setScrollLocked: () => {} });
export const useLandingNav = () => useContext(NavContext);

/**
 * Client-side motion for the landing page: Lenis smooth scrolling, in-page anchor
 * scrolling, reveals, card spotlights and the per-frame scroll-linked scenes.
 * The markup is server-rendered; elements are found via data-fx / data-coin.
 */
export default function LandingMotion({ className, children }: { className: string; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const reduceRef = useRef(false);

  const nav = useMemo<LandingNav>(() => {
    const targetTop = (hash: string) => {
      if (hash === "#top") return 0;
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      return el ? el.getBoundingClientRect().top + window.scrollY : null;
    };
    return {
      navigate(hash) {
        const top = targetTop(hash);
        if (top === null) return;
        const lenis = lenisRef.current;
        if (lenis) {
          // start() must come before scrollTo(): starting a stopped Lenis resets any running animation
          if (lenis.isStopped) lenis.start();
          lenis.scrollTo(top, { duration: 1.25, easing: (t) => 1 - Math.pow(1 - t, 4) });
        } else {
          document.documentElement.style.overflow = "";
          window.scrollTo({ top, behavior: reduceRef.current ? "auto" : "smooth" });
        }
      },
      setScrollLocked(locked) {
        const lenis = lenisRef.current;
        if (lenis) {
          if (locked) lenis.stop();
          else lenis.start();
        } else {
          document.documentElement.style.overflow = locked ? "hidden" : "";
        }
      },
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reduceRef.current = reduce;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    // phones and tablets: native scrolling and lighter per-frame work (far less GPU headroom)
    const touch = window.matchMedia("(hover: none), (pointer: coarse)").matches;

    const need = <T extends Element = HTMLElement>(selector: string): T => {
      const el = root.querySelector<T>(selector);
      if (!el) throw new Error(`Landing: missing element ${selector}`);
      return el;
    };
    const fx = <T extends Element = HTMLElement>(name: string) => need<T>(`[data-fx="${name}"]`);
    const coin = (name: string) => need(`[data-coin="${name}"]`);

    const header = fx("nav");
    const progressBar = fx("progress");
    const journey = fx("journey");
    const stage = fx("stage");
    const floor = fx<SVGElement>("floor");
    const coreGlow = fx("coreGlow");
    const heroCopy = fx("heroCopy");
    const scrollHint = fx("scrollHint");
    const feature = fx("feature");
    const world = fx("world");
    // the ring scene is drawn in a few depth groups that move together (see RingScene)
    const ringLayers = [...root.querySelectorAll<HTMLElement>('[data-fx="ringLayer"]')];
    const ringScales = [...root.querySelectorAll<HTMLElement>('[data-fx="ringScale"]')];
    const streaks = fx("streaks");
    const spinLow = fx("spinLow");
    const spinHigh = fx("spinHigh");
    const coinLayer = fx("coinLayer");
    const circuit = fx<SVGElement>("circuit");
    const about = fx("about");
    const stepsList = fx("steps");
    const steps = [...root.querySelectorAll<HTMLElement>("[data-step]")];
    const core = fx("core");
    const circles = fx<SVGElement>("circles");
    const coreTitle = fx("coreTitle");
    const joinArt = fx("joinArt");
    const halo = fx("halo");
    const wordmark = fx("wordmark");
    const attrs = [...root.querySelectorAll<HTMLElement>('[data-fx="attr"]')];
    const heroCoin = coin("hero");
    const artCoin = coin("art");
    const joinCoin = coin("join");

    const panelsOf = (spin: HTMLElement) =>
      [...spin.querySelectorAll<HTMLElement>("[data-angle]")].map((el) => ({
        el,
        a: Number(el.dataset.angle),
        out: el.querySelector<HTMLElement>("[data-out]")!,
        inner: el.querySelector<HTMLElement>("[data-inner]")!,
      }));
    const lowPanels = panelsOf(spinLow);
    const highPanels = panelsOf(spinHigh);

    const bits = [...root.querySelectorAll<HTMLElement>("[data-bit]")].map((el, i) => ({
      el,
      par: Number(el.dataset.par),
      ph: (i * 2.39) % 6, // fixed phase offsets so the particles don't bob in sync
    }));

    const setCoin = (c: HTMLElement, rx: number, ry: number, rz: number, extra = "") => {
      c.style.transform = coinTransform(rx, ry, rz, extra);
    };

    /* ---------- page background (overscroll areas match the page) ---------- */
    const html = document.documentElement;
    const prevHtmlBg = html.style.backgroundColor;
    html.style.backgroundColor = "#000";

    /* ---------- smooth scroll ---------- */
    // Mouse and trackpad only. Lenis listens to touch with { passive: false }, which makes every
    // swipe wait for the main thread: on a phone that is the stutter. Touch keeps native scrolling.
    const lenis =
      reduce || touch ? null : new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true, autoRaf: false });
    lenisRef.current = lenis;

    // In-page anchors outside the header (the header calls navigate() itself).
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (!a || !root.contains(a) || a.closest("[data-nav-link]")) return;
      const hash = a.getAttribute("href") ?? "";
      if (hash.length < 2) return;
      if (hash !== "#top" && !document.getElementById(decodeURIComponent(hash.slice(1)))) return;
      e.preventDefault();
      nav.navigate(hash);
    };
    root.addEventListener("click", onClick);

    /* ---------- card spotlight (follows the cursor) ---------- */
    const onPointerMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>("[data-spotlight]");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    if (finePointer) root.addEventListener("pointermove", onPointerMove, { passive: true });

    /* ---------- reveals ---------- */
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add(s.isIn);
            io.unobserve(entry.target);
          }
        }),
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );
    root.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

    /* ---------- frame loop ---------- */
    const { high } = RING;
    let raf = 0;
    let frameNo = 0;
    let first = true;
    let pSmooth = -1;
    let lastNow = performance.now();
    const t0 = lastNow;

    // Viewport size for the scene math. The stage is 100svh, so its height stays put while a
    // mobile browser's address bar slides in and out (window.innerHeight does not, which made
    // the hero jump mid-scroll). Re-measured only on real resizes.
    let vw = window.innerWidth;
    let vh = stage.clientHeight || window.innerHeight;
    let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const measure = () => {
      vw = window.innerWidth;
      vh = stage.clientHeight || window.innerHeight;
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };
    window.addEventListener("resize", measure);
    const sizeObserver = new ResizeObserver(measure);
    sizeObserver.observe(root);

    // Only sections near the screen are measured and animated each frame.
    const near = new Set<Element>();
    const nearObserver = new IntersectionObserver(
      (entries) => entries.forEach((e) => (e.isIntersecting ? near.add(e.target) : near.delete(e.target))),
      { rootMargin: "30% 0px 30% 0px" },
    );
    for (const el of [journey, about, stepsList, core, joinArt, wordmark, artCoin]) nearObserver.observe(el);

    // Pause every CSS animation inside sections that are off screen (streaks, circuit flow,
    // marquee, route dashes…). They kept the CPU busy even while nothing was visible.
    const idleObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.removeAttribute("data-idle");
          else e.target.setAttribute("data-idle", "");
        }),
      { rootMargin: "0px" },
    );
    root.querySelectorAll("main > section, main > div, footer").forEach((el) => idleObserver.observe(el));

    // Write a style only when its value changed: fewer style recalcs and repaints.
    const written = new WeakMap<HTMLElement | SVGElement, Map<string, string>>();
    const put = (el: HTMLElement | SVGElement, prop: string, value: string) => {
      let m = written.get(el);
      if (!m) written.set(el, (m = new Map()));
      if (m.get(prop) === value) return;
      m.set(prop, value);
      if (prop.startsWith("--")) el.style.setProperty(prop, value);
      else (el.style as unknown as Record<string, string>)[prop] = value;
    };

    const light = (panels: typeof lowPanels, spinDeg: number, glow: number) => {
      for (const o of panels) {
        const rad = ((o.a + spinDeg) * Math.PI) / 180; // 0 = facing viewer
        const sn = Math.sin(rad);
        const cs = Math.cos(rad);
        const g = clamp(0.04 + Math.pow(Math.max(0, 0.92 * sn + 0.3 * cs), 1.6)); // light from the right
        const gi = clamp(0.15 * glow + 0.9 * Math.max(0, -0.85 * sn - 0.25 * cs) * (0.45 + 0.55 * glow));
        // two decimals is visually identical and skips most repaints between frames
        put(o.out, "--g", g.toFixed(2));
        put(o.inner, "--gi", gi.toFixed(2));
      }
    };

    const frame = (now: number) => {
      lenis?.raf(now);
      frameNo += 1;
      const t = (now - t0) / 1000;
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      // ---- read phase (layout reads before any style writes; only for nearby sections) ----
      const sy = window.scrollY;
      const jr = near.has(journey) ? journey.getBoundingClientRect() : null;
      const abr = near.has(about) ? about.getBoundingClientRect() : null;
      const str = near.has(stepsList) ? stepsList.getBoundingClientRect() : null;
      const stepTops = str ? steps.map((el) => el.getBoundingClientRect().top) : [];
      const cr = vw > 980 && near.has(core) ? core.getBoundingClientRect() : null;
      const ar = near.has(joinArt) ? joinArt.getBoundingClientRect() : null;
      const wr = near.has(wordmark) ? wordmark.getBoundingClientRect() : null;
      const S = clamp(Math.min(vw / 1300, vh / 900), 0.32, 1.1);

      // ---- header: compact state + scroll progress ----
      if (header.dataset.scrolled !== String(sy > 24)) header.dataset.scrolled = String(sy > 24);
      put(progressBar, "transform", `scaleX(${(sy / maxScroll).toFixed(4)})`);

      // ---- journey (hero + ring): only while it is actually on screen ----
      if (jr && jr.bottom > 0 && jr.top < vh) {
        const range = Math.max(1, jr.height - vh);
        const pRaw = reduce ? 1 : clamp(-jr.top / range);
        // light damping so the scene glides instead of snapping to each scroll tick
        pSmooth = pSmooth < 0 || reduce ? pRaw : pSmooth + (pRaw - pSmooth) * (1 - Math.exp(-dt * (touch ? 18 : 14)));
        const p = pSmooth;
        const pIn = ease(seg(p, 0, 0.5));
        const copyOpacity = 1 - seg(p, 0.03, 0.2);
        put(heroCopy, "transform", `translate3d(0,${(-p * range * 0.6).toFixed(1)}px,0)`);
        put(heroCopy, "opacity", copyOpacity.toFixed(3));
        put(heroCopy, "visibility", copyOpacity < 0.02 ? "hidden" : "");
        put(scrollHint, "opacity", (1 - seg(p, 0, 0.06)).toFixed(3));
        put(floor, "--fl", (seg(p, 0.15, 0.5) * 0.5).toFixed(3));

        // ring rises from below into place
        const ringY0 = (vh * 0.5) / S + 210;
        const ringY1 = (-vh * 0.1) / S;
        const ringY = lerp(ringY0, ringY1, pIn);
        const rs = lerp(0.86, 1, pIn);
        put(world, "transform", `scale(${S.toFixed(4)})`);
        const ringMove = `translate3d(0,${ringY.toFixed(1)}px,0)`;
        const ringSize = `scale(${rs.toFixed(4)})`;
        for (const el of ringLayers) put(el, "transform", ringMove);
        for (const el of ringScales) put(el, "transform", ringSize);
        const glow = seg(p, 0.3, 0.58);
        put(coreGlow, "--glow", (0.25 + glow * 0.75).toFixed(3));
        put(streaks, "--glow", glow.toFixed(3));

        // spin + per-panel lighting (every other frame on touch devices)
        const spin = t * 7 + p * 120;
        const spinHi = -spin * 1.25 + 18;
        put(spinLow, "transform", `rotateY(${spin.toFixed(2)}deg)`);
        put(spinHigh, "transform", `rotateY(${spinHi.toFixed(2)}deg)`);
        if (!touch || frameNo % 2 === 0) {
          light(lowPanels, spin, glow);
          light(highPanels, spinHi, glow);
        }

        // coin hovers, then drops into the upper ring with one smooth flip
        const drop = easeIO(seg(p, 0.06, 0.5));
        const coinY0 = (vh * 0.24) / S + 40;
        const coinY1 = ringY + ((high.y - high.h / 2) * Math.cos(TILT_RAD) + 40) * rs;
        const coinOpacity = 1 - seg(p, 0.42, 0.52);
        put(coinLayer, "transform", `translate3d(0,${lerp(coinY0, coinY1, drop).toFixed(1)}px,0)`);
        put(coinLayer, "opacity", coinOpacity.toFixed(3));
        put(circuit, "opacity", (1 - seg(p, 0.05, 0.22)).toFixed(3));
        if (coinOpacity > 0) {
          const bob = Math.sin(t * 1.4) * 6 * (1 - drop);
          setCoin(
            heroCoin,
            lerp(-10, 64, drop),
            Math.sin(t * 0.9) * 12 - 46 + drop * 360,
            lerp(-18, 0, drop),
            `translateY(${bob.toFixed(2)}px) scale(${lerp(1, 0.42, drop).toFixed(4)})`,
          );
        }

        for (const b of bits) {
          put(b.el, "transform", `translate3d(0,${(-p * 260 * b.par + Math.sin(t * 0.8 + b.ph) * 5).toFixed(1)}px,0)`);
        }

        const f = ease(seg(p, 0.52, 0.74));
        put(feature, "opacity", f.toFixed(3));
        put(feature, "transform", `translate3d(0,${((1 - f) * 40).toFixed(1)}px,0)`);
        // the blur-in is a desktop nicety; filters are expensive on phone GPUs
        if (!touch) put(feature, "filter", f < 1 ? `blur(${((1 - f) * 8).toFixed(1)}px)` : "");
      }

      // ---- about: words light up as the paragraph scrolls through ----
      if (abr) {
        const q = reduce ? 1 : clamp((vh * 0.85 - abr.top) / (abr.height + vh * 0.3));
        put(about, "--p", q.toFixed(3));
      }

      // ---- how it works: timeline fill + active steps ----
      if (str) {
        const line = vh * 0.6;
        const fill = reduce ? 1 : clamp((line - str.top) / str.height);
        put(stepsList, "--fill", fill.toFixed(3));
        steps.forEach((el, i) => {
          const on = reduce || stepTops[i] < line;
          if (el.classList.contains(s.stepOn) !== on) el.classList.toggle(s.stepOn, on);
        });
      }

      // ---- core guarantees: cards spread out from the centre (desktop layout only) ----
      if (cr && cr.top < vh && cr.bottom > 0) {
        const q = reduce ? 1 : ease(clamp((vh - cr.top) / (vh * 0.95)));
        const off = (1 - q) * 230;
        attrs.forEach((a, i) => {
          const dir = i % 2 === 0 ? 1 : -1;
          const vy = i < 2 ? (1 - q) * 70 : -(1 - q) * 70;
          put(a, "transform", `translate3d(${(dir * off).toFixed(1)}px,${vy.toFixed(1)}px,0) scale(${lerp(0.86, 1, q).toFixed(4)})`);
          put(a, "opacity", clamp(q * 1.6 - 0.1).toFixed(3));
        });
        put(circles, "transform", `translate(-50%,-50%) scale(${lerp(0.55, 1, q).toFixed(4)}) rotate(${((1 - q) * -40).toFixed(2)}deg)`);
        put(circles, "opacity", q.toFixed(3));
        put(coreTitle, "opacity", clamp(q * 1.4).toFixed(3));
        put(coreTitle, "transform", `translate(-50%,-50%) scale(${lerp(0.9, 1, q).toFixed(4)})`);
      }

      // ---- feature card coin (only while on screen) ----
      if (near.has(artCoin)) {
        setCoin(artCoin, 18, -28 + Math.sin(t * 0.8) * 16, -24, `translateY(${(Math.sin(t * 1.2) * 4).toFixed(2)}px)`);
      }

      // ---- CTA coin: scroll-linked tilt ----
      if (ar && ar.top < vh && ar.bottom > 0) {
        const k = clamp((vh - ar.top) / (vh + ar.height));
        setCoin(joinCoin, 56 - k * 10, -34 + k * 40 + Math.sin(t * 0.7) * 3, -30 + k * 8);
        put(halo, "transform", `rotate(${(k * 50).toFixed(2)}deg)`);
      }

      // ---- footer wordmark rises into place ----
      if (wr && wr.top < vh && wr.bottom > 0) {
        const k = clamp((vh - wr.top) / (vh * 0.6));
        put(wordmark, "transform", `translate3d(0,${((1 - ease(k)) * 40).toFixed(1)}%,0)`);
      }

      // reveal the 3D scene only once it has been positioned for this viewport
      if (first) {
        world.classList.add(s.ready);
        first = false;
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      nearObserver.disconnect();
      idleObserver.disconnect();
      sizeObserver.disconnect();
      window.removeEventListener("resize", measure);
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointermove", onPointerMove);
      lenis?.destroy();
      lenisRef.current = null;
      html.style.backgroundColor = prevHtmlBg;
      html.style.overflow = "";
    };
  }, [nav]);

  return (
    <NavContext.Provider value={nav}>
      <div ref={rootRef} className={className}>
        {children}
      </div>
    </NavContext.Provider>
  );
}
