import Link from "next/link";
import { Sora, Unbounded } from "next/font/google";
import { Fragment, type ReactNode } from "react";
import s from "./landing.module.css";
import LandingMotion from "./LandingMotion";
import Header from "./Header";
import EarlyAccessForm from "./EarlyAccessForm";
import Faq from "./Faq";
import { Circuit, Coin, Floor, FloatingBits, MarkSprite, RingScene } from "./Scene";
import { GitHubLogo, Icon, Mark, XLogo } from "./icons";
import { cx, vars } from "./ui";
import {
  ABOUT_FACTS,
  ABOUT_STATEMENT,
  CONTACTS,
  CORRIDORS,
  FAQ,
  FEATURES,
  GUARANTEES,
  LINKS,
  MARQUEE,
  NAV,
  RAILS,
  ROUTE,
  STEPS,
  type Feature,
} from "./content";

/* Futuristic display face for headings, geometric sans for body. Mono labels use the
   JetBrains Mono variable the root layout already provides. */
const display = Unbounded({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-display",
  display: "swap",
});
const body = Sora({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

/* ---------- small building blocks ---------- */

function Kicker({ n, label }: { n: string; label: string }) {
  return (
    <span className={s.kicker}>
      <span className={s.kickerNum}>{n}</span>
      <span className={s.kickerLine} aria-hidden="true" />
      {label}
    </span>
  );
}

/** Heading whose words rise out of a mask, one after another, when scrolled into view. */
function SplitTitle({ text, as: Tag = "h2", className }: { text: string; as?: "h2" | "h3"; className?: string }) {
  const words = text.split(" ");
  return (
    <Tag className={cx(s.title, s.splitTitle, className)} data-reveal="" aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className={s.tw} aria-hidden="true">
            <span style={vars({ "--i": i })}>{w}</span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}

function SectionHead({
  n,
  kicker,
  title,
  lede,
  center = false,
}: {
  n: string;
  kicker: string;
  title: string;
  lede?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={cx(s.head, center && s.headCenter)}>
      <div className={s.rvT} data-reveal="">
        <Kicker n={n} label={kicker} />
      </div>
      <SplitTitle text={title} />
      {lede && (
        <p className={cx(s.lede, s.rvT)} data-reveal="" style={vars({ "--d": ".15s" })}>
          {lede}
        </p>
      )}
    </div>
  );
}

function ExternalOrInternal({
  href,
  external,
  className,
  children,
}: {
  href: string;
  external?: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (external) {
    return (
      <a className={className} href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  if (href.startsWith("/")) {
    return (
      <Link className={className} href={href}>
        {children}
      </Link>
    );
  }
  return (
    <a className={className} href={href}>
      {children}
    </a>
  );
}

const FEATURE_CLASS: Record<string, string> = {
  escrow: s.cEscrow,
  verify: s.cVerify,
  bonded: s.cBonded,
  ai: s.cAi,
  private: s.cPrivate,
};

function FeatureCard({ f, i }: { f: Feature; i: number }) {
  return (
    <article className={cx(s.card, FEATURE_CLASS[f.id], s.rv)} data-reveal="" data-spotlight="" style={vars({ "--d": `${i * 0.07}s` })}>
      <span className={s.cardGlow} aria-hidden="true" />
      <div className={s.cardMain}>
        <div className={s.cardTop}>
          <span className={s.cardIcon}>
            <Icon name={f.icon} />
          </span>
          <span className={s.cardTag}>{f.tag}</span>
        </div>
        <div className={s.cardBody}>
          <h3>{f.title}</h3>
          <p>{f.body}</p>
          {f.points && (
            <ul className={s.cardPoints}>
              {f.points.map((p) => (
                <li key={p}>
                  <Icon name="check" strokeWidth={2.2} />
                  {p}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {f.id === "escrow" && (
        <div className={s.cardArt} aria-hidden="true">
          <div className={s.artStage}>
            <svg className={s.orbit} viewBox="0 0 260 240">
              <defs>
                <linearGradient id="fl-orb" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="#cfff8a" />
                  <stop offset=".6" stopColor="#9ed85c" />
                  <stop offset="1" stopColor="#cfff8a" stopOpacity=".2" />
                </linearGradient>
              </defs>
              <ellipse cx="130" cy="120" rx="118" ry="44" transform="rotate(-28 130 120)" fill="none" stroke="url(#fl-orb)" strokeWidth="10" opacity=".55" />
              <path d="M214 30l12 12M226 30l-12 12" stroke="rgba(255,255,255,.45)" strokeWidth="1.6" />
              <circle cx="232" cy="52" r="5" fill="none" stroke="#ff3b1f" strokeWidth="1.4" />
              <circle cx="198" cy="214" r="7" fill="none" stroke="#ff3b1f" strokeWidth="1.4" />
              <circle cx="36" cy="128" r="3.5" fill="#f8a623" />
              <circle cx="166" cy="208" r="2.5" fill="#f8a623" />
            </svg>
            <div className={s.artCoin}>
              <Coin name="art" size={128} depth={22} initial={[18, -28, -24]} />
            </div>
            <svg className={cx(s.orbit, s.orbitFront)} viewBox="0 0 260 240">
              <path d="M38 165 A118 44 -28 0 0 236 70" fill="none" stroke="url(#fl-orb)" strokeWidth="10" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      )}
    </article>
  );
}

/* ---------- page ---------- */

export default function Landing() {
  let wordIndex = 0;
  const aboutWords = ABOUT_STATEMENT.flatMap(([text, accent]) =>
    text.split(" ").map((w) => ({ w, accent: !!accent, i: wordIndex++ })),
  );

  return (
    <LandingMotion className={cx(s.root, display.variable, body.variable)}>
      <MarkSprite />
      <Header />

      <main id="top">
        {/* ============ HERO + RING (pinned scroll scene) ============ */}
        <section className={s.journey} data-fx="journey" aria-label="Introducing Fulfil">
          <div className={s.stage} data-fx="stage">
            <Floor />

            <div className={s.heroCopy} data-fx="heroCopy">
              <h1>
                <span className={s.line}>
                  <span>Introducing Fulfil:</span>
                </span>
                <span className={s.line}>
                  <span>Verified Stablecoin Payouts</span>
                </span>
              </h1>
              <p>
                Pay in stablecoins, deliver local currency to a bank account, and release funds only after the payout is
                proven on QDay Aevum.
              </p>
              <div className={s.heroCtas}>
                <Link className={cx(s.ctaBtn, s.ctaBtnLg)} href="/app">
                  <span>Launch app</span>
                  <span className={s.ctaBtnIcon}>
                    <Icon name="arrowRight" strokeWidth={2} />
                  </span>
                </Link>
                <a className={s.ghostBtnLg} href="#how">
                  <span className={s.playIcon}>
                    <Icon name="play" />
                  </span>
                  See how it works
                </a>
              </div>
            </div>

            <div className={s.world} data-fx="world">
              <RingScene />
              <FloatingBits />
              <div className={s.layer} data-fx="coinLayer">
                <Circuit />
                <Coin name="hero" size={190} depth={40} initial={[-10, -46, -18]} />
              </div>
            </div>

            <div className={s.feature} data-fx="feature">
              <span className={s.featureKicker}>Verify before release</span>
              <h2>Locked until it’s proven</h2>
              <p>
                tUSD8 waits in escrow while a bonded operator pays out in local currency. The contract releases it only
                when a signed receipt for that exact payout checks out.
              </p>
            </div>

            <a className={s.scrollHint} href="#about" data-fx="scrollHint" aria-label="Scroll to About">
              <span className={s.mouse} aria-hidden="true">
                <i />
              </span>
              Scroll to explore
            </a>
            <div className={s.grain} />
          </div>
        </section>

        {/* ============ MARQUEE ============ */}
        <div className={s.marquee} aria-hidden="true">
          <div className={s.marqueeTrack}>
            {[...MARQUEE, ...MARQUEE].map((t, i) => (
              <span key={i} className={s.marqueeItem}>
                {t}
                <i className={s.marqueeStar} />
              </span>
            ))}
          </div>
        </div>

        {/* ============ ABOUT ============ */}
        <section className={s.about} id="about">
          <div className={s.wrap}>
            <div className={s.aboutGrid}>
              <div className={s.aboutSide}>
                <div className={s.rvT} data-reveal="">
                  <Kicker n="01" label="About" />
                </div>
                <p className={cx(s.aboutSideText, s.rvT)} data-reveal="" style={vars({ "--d": ".1s" })}>
                  Fulfil is a settlement protocol for stablecoin-to-local-currency payouts, built on QDay Aevum.
                </p>
                <a className={cx(s.textLink, s.rvT)} data-reveal="" style={vars({ "--d": ".2s" })} href="#how">
                  See how it works <Icon name="arrowRight" />
                </a>
              </div>
              <p className={s.aboutStatement} data-fx="about" style={vars({ "--n": aboutWords.length })}>
                {aboutWords.map(({ w, accent, i }) => (
                  <span key={i}>
                    <span className={cx(s.word, accent && s.wordAccent)} style={vars({ "--i": i })}>
                      {w}
                    </span>{" "}
                  </span>
                ))}
              </p>
            </div>

            <div className={s.facts} data-reveal="">
              {ABOUT_FACTS.map((f, i) => (
                <div key={f.label} className={s.fact} style={vars({ "--i": i })}>
                  <span className={s.factLabel}>{f.label}</span>
                  <strong className={s.factValue}>{f.value}</strong>
                  <span className={s.factNote}>{f.note}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ FEATURES ============ */}
        <section className={cx(s.section, s.light, s.features)} id="features">
          <div className={s.wrap}>
            <SectionHead
              n="02"
              kicker="Features"
              title="Everything a payout needs to be provable"
              lede="Five building blocks, all enforced by a single escrow contract on QDay Aevum."
            />
            <div className={s.bento}>
              {FEATURES.map((f, i) => (
                <FeatureCard key={f.id} f={f} i={i} />
              ))}
            </div>
          </div>
        </section>

        {/* ============ HOW IT WORKS ============ */}
        <section className={cx(s.section, s.how)} id="how">
          <div className={cx(s.wrap, s.howGrid)}>
            <div className={s.howIntro}>
              <SectionHead
                n="03"
                kicker="How it works"
                title="From intent to payout in four verifiable steps"
                lede="Every step is a contract call, so every state change is recorded on-chain."
              />
              <div className={cx(s.howActions, s.rvT)} data-reveal="" style={vars({ "--d": ".25s" })}>
                <Link className={s.ctaBtn} href="/app">
                  <span>Try it on testnet</span>
                  <span className={s.ctaBtnIcon}>
                    <Icon name="arrowRight" strokeWidth={2} />
                  </span>
                </Link>
              </div>
            </div>

            <ol className={s.steps} data-fx="steps">
              {STEPS.map((step, i) => (
                <li key={step.title} className={s.step} data-step="">
                  <span className={s.stepDot}>
                    <Icon name={step.icon} />
                  </span>
                  <div className={s.stepCard}>
                    <div className={s.stepHead}>
                      <span className={s.stepNum}>Step {String(i + 1).padStart(2, "0")}</span>
                      <code className={s.stepCall}>{step.call}</code>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ CORRIDORS ============ */}
        <section className={cx(s.section, s.light, s.corridors)} id="corridors">
          <div className={s.wrap}>
            <SectionHead
              n="04"
              kicker="Corridors"
              title="One intent format. Every corridor."
              lede="Nigeria’s NGN is the first corridor. KES, GHS, EUR and PHP plug in as configuration, not hard-coded country logic, as local partners come online."
            />

            <div className={s.corridorLayout}>
              <div className={cx(s.routeCard, s.rv)} data-reveal="">
                <div className={s.routeTitle}>
                  <span>Example route</span>
                  <span className={s.routePair}>tUSD8 → NGN</span>
                </div>
                <ol className={s.route}>
                  {ROUTE.map((node) => (
                    <li key={node.title} className={s.routeNode}>
                      <span className={s.routeIcon}>
                        <Icon name={node.icon} />
                      </span>
                      <span className={s.routeLabel}>
                        <strong>{node.title}</strong>
                        <span>{node.sub}</span>
                      </span>
                      <span className={s.routeState}>{node.state}</span>
                    </li>
                  ))}
                </ol>
                <p className={s.routeFoot}>
                  <Icon name="receiptCheck" />
                  Receipt verified on-chain, then escrow releases to the operator.
                </p>
              </div>

              <div className={s.corridorGrid}>
                {CORRIDORS.map((c, i) => (
                  <div
                    key={c.code}
                    className={cx(s.corridor, c.live && s.corridorLive, s.rv)}
                    data-reveal=""
                    style={vars({ "--d": `${i * 0.06}s` })}
                  >
                    <span className={s.corridorSym} style={vars({ "--fs": c.symbol.length > 1 ? "15px" : "22px" })}>
                      {c.symbol}
                    </span>
                    <div className={s.corridorHead}>
                      <div>
                        <strong className={s.corridorCode}>{c.code}</strong>
                        <span className={s.corridorRegion}>{c.region}</span>
                      </div>
                      <span className={cx(s.status, c.live && s.statusLive)}>
                        {c.live && <span className={s.liveDot} aria-hidden="true" />}
                        {c.live ? "Live" : "Planned"}
                      </span>
                    </div>
                    <p className={s.corridorNote}>{c.note}</p>
                  </div>
                ))}
                <a className={cx(s.corridor, s.corridorMore, s.rv)} data-reveal="" style={vars({ "--d": ".3s" })} href="#contact">
                  <span className={s.corridorSym}>
                    <Icon name="plus" strokeWidth={2} />
                  </span>
                  <div className={s.corridorHead}>
                    <div>
                      <strong className={s.corridorCode}>Your corridor?</strong>
                      <span className={s.corridorRegion}>Local partners welcome</span>
                    </div>
                  </div>
                  <p className={s.corridorNote}>
                    New corridors are configuration, not new contracts. <span className={s.inlineArrow}>Get in touch →</span>
                  </p>
                </a>
              </div>
            </div>

            <div className={cx(s.rails, s.rvT)} data-reveal="">
              <span className={s.railsLabel}>Payout rails</span>
              {RAILS.map((r) => (
                <div key={r.label} className={s.rail}>
                  <span className={s.railIcon}>
                    <Icon name={r.icon} />
                  </span>
                  <span className={s.railText}>
                    <strong>{r.label}</strong>
                    <span>{r.status}</span>
                  </span>
                  <span className={cx(s.status, r.live && s.statusLive)}>{r.live ? "Testnet" : "Planned"}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ SECURITY ============ */}
        <section className={cx(s.section, s.security)} id="security">
          <div className={s.wrap}>
            <SectionHead
              n="05"
              kicker="Security"
              title="Guarantees, not promises"
              lede="Four properties the FulfilEscrow contract enforces on every single payout."
              center
            />

            <div className={s.core} data-fx="core">
              <svg className={s.circles} data-fx="circles" viewBox="0 0 760 760" aria-hidden="true">
                <defs>
                  <linearGradient id="fl-arc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff" stopOpacity="0" />
                    <stop offset=".25" stopColor="#fff" stopOpacity=".55" />
                    <stop offset=".75" stopColor="#fff" stopOpacity=".55" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <circle cx="380" cy="380" r="235" stroke="url(#fl-arc)" strokeWidth="1.2" />
                <circle cx="380" cy="380" r="300" stroke="url(#fl-arc)" strokeWidth="1" opacity=".6" />
                <circle cx="380" cy="380" r="365" stroke="url(#fl-arc)" strokeWidth="1" opacity=".35" />
              </svg>
              <div className={s.coreTitle} data-fx="coreTitle">
                Core
                <br />
                Guarantees
              </div>
              {GUARANTEES.map((g, i) => (
                <article key={g.title} className={cx(s.attr, [s.a1, s.a2, s.a3, s.a4][i])} data-fx="attr">
                  <span className={s.attrIcon}>
                    <Icon name={g.icon} />
                  </span>
                  <h3>{g.title}</h3>
                  <p>{g.body}</p>
                </article>
              ))}
              <span className={cx(s.joint, s.jointL)} aria-hidden="true" />
              <span className={cx(s.joint, s.jointR)} aria-hidden="true" />
            </div>

            <p className={cx(s.secNote, s.rvT)} data-reveal="">
              <Icon name="shieldCheck" />
              Testnet only. The contracts are unaudited, so don’t use real funds or real bank details.
            </p>
          </div>
        </section>

        {/* ============ FAQ ============ */}
        <section className={cx(s.section, s.light, s.faq)} id="faq">
          <div className={cx(s.wrap, s.faqGrid)}>
            <div className={s.faqIntro}>
              <SectionHead
                n="06"
                kicker="FAQ"
                title="Questions, answered"
                lede="The short version of how Fulfil keeps payouts honest on testnet."
              />
              <a className={cx(s.faqContact, s.rvT)} data-reveal="" style={vars({ "--d": ".25s" })} href="#contact">
                <span className={s.faqContactIcon}>
                  <Icon name="mail" />
                </span>
                <span>
                  <strong>Still curious?</strong>
                  <span>Ask us anything about the protocol.</span>
                </span>
                <Icon name="arrowRight" className={s.faqContactArrow} />
              </a>
            </div>
            <div className={s.rv} data-reveal="" style={vars({ "--d": ".1s" })}>
              <Faq items={FAQ} />
            </div>
          </div>
        </section>

        {/* ============ CONTACT ============ */}
        <section className={cx(s.section, s.light, s.join)} id="contact">
          <div className={s.wrap}>
            <div className={cx(s.joinCard, s.rv)} data-reveal="">
              <div className={s.joinCopy}>
                <Kicker n="07" label="Contact" />
                <h2>Join the Fulfil Testnet</h2>
                <p>
                  Send your first verified payout on Aevum, or register as a liquidity operator and fulfil local-currency
                  payments.
                </p>
                <EarlyAccessForm />
              </div>
              <div className={s.joinArt} data-fx="joinArt" aria-hidden="true">
                <div className={s.halo} data-fx="halo" />
                <div className={s.spray} />
                <div className={s.joinCoin}>
                  <Coin name="join" size={440} depth={70} warm initial={[56, -34, -30]} />
                </div>
              </div>
            </div>

            <div className={s.contactGrid}>
              {CONTACTS.map((c, i) => (
                <div key={c.title} className={s.rv} data-reveal="" style={vars({ "--d": `${i * 0.08}s` })}>
                  <ExternalOrInternal href={c.href} external={c.external} className={s.contactCard}>
                    <span className={s.contactIcon}>
                      <Icon name={c.icon} />
                    </span>
                    <strong>{c.title}</strong>
                    <span className={s.contactBody}>{c.body}</span>
                    <span className={s.contactCta}>
                      {c.cta}
                      <Icon name={c.external ? "arrowUpRight" : "arrowRight"} />
                    </span>
                  </ExternalOrInternal>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ============ FOOTER ============ */}
      <footer className={s.foot}>
        <div className={s.wrap}>
          <div className={s.footTop}>
            <div className={s.footBrand}>
              <a className={s.brand} href="#top" aria-label="Back to top">
                <span className={s.brandMark}>
                  <Mark />
                </span>
                <span className={s.brandName}>Fulfil</span>
              </a>
              <p>Verified stablecoin payouts. Escrow in, local currency out, released only on proof.</p>
              <a className={s.mail} href={`mailto:${LINKS.email}`}>
                {LINKS.email}
              </a>
              <div className={s.social}>
                <a href="#" aria-label="Fulfil on X">
                  <XLogo />
                </a>
                <a href="#" aria-label="Fulfil on GitHub">
                  <GitHubLogo />
                </a>
              </div>
            </div>
            <div className={s.cols}>
              {NAV.filter((e) => e.kind === "menu").map((menu) => (
                <div key={menu.id}>
                  <h4>{menu.label}</h4>
                  {menu.id === "product" && (
                    <>
                      <a href="#how">How it works</a>
                      <a href="#corridors">Corridors</a>
                    </>
                  )}
                  {menu.links.map((l) => (
                    <ExternalOrInternal key={l.href} href={l.href} external={l.external}>
                      {l.label}
                    </ExternalOrInternal>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className={s.footBottom}>
            <p className={s.legal}>
              © 2026 Fulfil. Testnet only: tUSD8 is a test token, bank rails shown are simulated, and contracts are
              unaudited. Do not use real funds or real bank details.
            </p>
            <a className={s.toTop} href="#top">
              Back to top
              <span className={s.toTopIcon}>
                <Icon name="arrowUp" />
              </span>
            </a>
          </div>
        </div>
        <div className={s.wordmark} data-fx="wordmark" aria-hidden="true">
          Fulfil
        </div>
      </footer>
    </LandingMotion>
  );
}
