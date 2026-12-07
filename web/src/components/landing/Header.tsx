"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import s from "./landing.module.css";
import { LINKS, NAV, SECTION_IDS, type MenuLink, type NavEntry } from "./content";
import { Icon, Mark } from "../icons";
import { useLandingNav } from "./LandingMotion";
import { cx, vars } from "./ui";

const CLOSE_DELAY = 140;
const DESKTOP_QUERY = "(min-width: 1121px)";

const entryFor = (sectionId: string | null) =>
  sectionId === null
    ? -1
    : NAV.findIndex((e) =>
        e.kind === "link" ? e.href === `#${sectionId}` : e.links.some((l) => l.href === `#${sectionId}`),
      );

export default function Header() {
  const { navigate, setScrollLocked } = useLandingNav();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  const headerRef = useRef<HTMLElement>(null);
  const blobRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const closeTimer = useRef<number | undefined>(undefined);
  const hoverOpenedAt = useRef(0);

  /* ---------- dropdown open/close with hover intent ---------- */
  const openNow = useCallback((id: string, viaHover: boolean) => {
    window.clearTimeout(closeTimer.current);
    if (viaHover) hoverOpenedAt.current = performance.now();
    setOpenMenu(id);
  }, []);
  const closeSoon = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpenMenu(null), CLOSE_DELAY);
  }, []);
  const closeAll = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    setOpenMenu(null);
    setMobileOpen(false);
  }, []);

  /** In-page links smooth-scroll; menus close first. */
  const onNavClick = (e: ReactMouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith("#") || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    closeAll();
    navigate(href);
  };

  /* ---------- scroll spy ---------- */
  useEffect(() => {
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        setActive(SECTION_IDS.find((id) => visible.has(id)) ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const id of SECTION_IDS) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  /* ---------- sliding highlight behind the nav items ---------- */
  const activeIndex = entryFor(active);
  const openIndex = openMenu ? NAV.findIndex((e) => e.kind === "menu" && e.id === openMenu) : -1;
  const target = hover ?? (openIndex >= 0 ? openIndex : activeIndex);
  useEffect(() => {
    const blob = blobRef.current;
    if (!blob) return;
    const place = () => {
      const el = target >= 0 ? itemRefs.current[target] : null;
      if (!el) {
        blob.style.opacity = "0";
        return;
      }
      blob.style.opacity = "1";
      blob.style.width = `${el.offsetWidth}px`;
      blob.style.transform = `translateX(${el.offsetLeft}px)`;
    };
    place();
    window.addEventListener("resize", place);
    document.fonts?.ready.then(place).catch(() => {});
    return () => window.removeEventListener("resize", place);
  }, [target]);

  /* ---------- global listeners: Escape, outside click, breakpoint ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const openBtn = openMenu ? headerRef.current?.querySelector<HTMLButtonElement>(`[aria-controls="menu-${openMenu}"]`) : null;
      closeAll();
      openBtn?.focus();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setOpenMenu(null);
    };
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onBreakpoint = () => mq.matches && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    mq.addEventListener("change", onBreakpoint);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
      mq.removeEventListener("change", onBreakpoint);
    };
  }, [openMenu, closeAll]);

  useEffect(() => {
    setScrollLocked(mobileOpen);
    return () => setScrollLocked(false);
  }, [mobileOpen, setScrollLocked]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  /* ---------- render helpers ---------- */
  const menuLink = (link: MenuLink, i: number, mobile = false) => {
    const inner = (
      <>
        <span className={s.menuIcon}>
          <Icon name={link.icon} />
        </span>
        <span className={s.menuText}>
          <span className={s.menuLabel}>
            {link.label}
            {link.external && <Icon name="arrowUpRight" className={s.extIcon} />}
          </span>
          <span className={s.menuDesc}>{link.description}</span>
        </span>
        {!mobile && <Icon name="arrowRight" className={s.menuArrow} />}
      </>
    );
    const props = { className: s.menuItem, style: vars({ "--i": i }) };
    if (link.external) {
      return (
        <a key={link.href} {...props} href={link.href} target="_blank" rel="noopener noreferrer" onClick={closeAll}>
          {inner}
        </a>
      );
    }
    if (!link.href.startsWith("#")) {
      return (
        <Link key={link.href} {...props} href={link.href} onClick={closeAll}>
          {inner}
        </Link>
      );
    }
    return (
      <a key={link.href} {...props} href={link.href} data-nav-link="" onClick={(e) => onNavClick(e, link.href)}>
        {inner}
      </a>
    );
  };

  const desktopItem = (entry: NavEntry, i: number) => {
    const isActive = i === activeIndex;
    if (entry.kind === "link") {
      return (
        <li
          key={entry.label}
          ref={(el) => {
            itemRefs.current[i] = el;
          }}
          className={cx(s.navItem, isActive && s.navItemActive)}
          onPointerEnter={() => setHover(i)}
          onPointerLeave={() => setHover(null)}
        >
          <a
            className={s.navLink}
            href={entry.href}
            data-nav-link=""
            aria-current={isActive ? "true" : undefined}
            onClick={(e) => onNavClick(e, entry.href)}
          >
            {entry.label}
          </a>
        </li>
      );
    }
    const open = openMenu === entry.id;
    const menuId = `menu-${entry.id}`;
    return (
      <li
        key={entry.id}
        ref={(el) => {
          itemRefs.current[i] = el;
        }}
        className={cx(s.navItem, isActive && s.navItemActive, open && s.navItemOpen)}
        onPointerEnter={(e) => {
          setHover(i);
          if (e.pointerType === "mouse") openNow(entry.id, true);
        }}
        onPointerLeave={(e) => {
          setHover(null);
          if (e.pointerType === "mouse") closeSoon();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeSoon();
        }}
      >
        <button
          type="button"
          className={s.navLink}
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => {
            // a hover just opened it: keep it open instead of toggling it shut
            if (open && performance.now() - hoverOpenedAt.current < 500) return;
            if (open) setOpenMenu(null);
            else openNow(entry.id, false);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              openNow(entry.id, false);
              requestAnimationFrame(() =>
                document.getElementById(menuId)?.querySelector<HTMLElement>("a")?.focus(),
              );
            }
          }}
        >
          {entry.label}
          <Icon name="chevronDown" className={s.chev} strokeWidth={2} />
        </button>

        <div
          id={menuId}
          className={cx(s.menu, entry.featured && s.menuWide, open && s.menuOpen)}
          inert={!open}
          onPointerEnter={() => window.clearTimeout(closeTimer.current)}
        >
          <div className={s.menuPanel}>
            <div className={s.menuList}>{entry.links.map((link, j) => menuLink(link, j))}</div>
            {entry.featured && (
              <Link href="/app" className={s.menuFeature} onClick={closeAll}>
                <span className={s.menuFeatureGlow} aria-hidden="true" />
                <span className={s.menuFeatureKicker}>
                  <span className={s.liveDot} aria-hidden="true" />
                  Testnet is live
                </span>
                <span className={s.menuFeatureTitle}>Send your first verified payout</span>
                <span className={s.menuFeatureBody}>Create an intent, fund escrow and watch the contract settle it.</span>
                <span className={s.menuFeatureCta}>
                  Launch app <Icon name="arrowRight" />
                </span>
              </Link>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <header ref={headerRef} className={s.header} data-fx="nav">
      <div className={s.headerBar}>
        <a className={s.brand} href="#top" data-nav-link="" aria-label="Fulfil home" onClick={(e) => onNavClick(e, "#top")}>
          <span className={s.brandMark}>
            <Mark />
          </span>
          <span className={s.brandName}>Fulfil</span>
        </a>

        <nav className={s.navMain} aria-label="Primary">
          <div className={s.navTrack}>
            <span ref={blobRef} className={s.navBlob} aria-hidden="true" />
            <ul className={s.navList}>{NAV.map(desktopItem)}</ul>
          </div>
        </nav>

        <div className={s.headerActions}>
          <a className={s.ghostBtn} href="#contact" data-nav-link="" onClick={(e) => onNavClick(e, "#contact")}>
            Contact
          </a>
          <Link className={s.ctaBtn} href="/app">
            <span>Launch app</span>
            <span className={s.ctaBtnIcon}>
              <Icon name="arrowRight" strokeWidth={2} />
            </span>
          </Link>
          <button
            type="button"
            className={cx(s.burger, mobileOpen && s.burgerOpen)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={() => setMobileOpen((o) => !o)}
          >
            <span />
            <span />
          </button>
        </div>

        <span className={s.headerProgress} aria-hidden="true">
          <span data-fx="progress" />
        </span>
      </div>

      {/* ---------- mobile sheet ---------- */}
      <div id="mobile-menu" className={cx(s.sheet, mobileOpen && s.sheetOpen)} inert={!mobileOpen} data-lenis-prevent="">
        <button type="button" className={s.sheetBackdrop} aria-label="Close menu" tabIndex={-1} onClick={closeAll} />
        <div className={s.sheetPanel}>
          <nav aria-label="Mobile" className={s.sheetNav}>
            {NAV.map((entry, i) =>
              entry.kind === "link" ? (
                <a
                  key={entry.label}
                  className={cx(s.sheetLink, i === activeIndex && s.sheetLinkActive)}
                  href={entry.href}
                  data-nav-link=""
                  style={vars({ "--i": i })}
                  onClick={(e) => onNavClick(e, entry.href)}
                >
                  {entry.label}
                  <Icon name="arrowRight" />
                </a>
              ) : (
                <div key={entry.id} className={s.sheetGroup} style={vars({ "--i": i })}>
                  <p className={s.sheetGroupTitle}>{entry.label}</p>
                  <div className={s.sheetGroupList}>{entry.links.map((link, j) => menuLink(link, j, true))}</div>
                </div>
              ),
            )}
          </nav>
          <div className={s.sheetFooter}>
            <Link className={cx(s.ctaBtn, s.ctaBtnBlock)} href="/app" onClick={closeAll}>
              <span>Launch app</span>
              <span className={s.ctaBtnIcon}>
                <Icon name="arrowRight" strokeWidth={2} />
              </span>
            </Link>
            <a className={s.sheetMail} href={`mailto:${LINKS.email}`}>
              {LINKS.email}
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
