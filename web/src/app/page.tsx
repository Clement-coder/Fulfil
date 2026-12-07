const flowSteps = [
  {
    step: "01",
    title: "Quote & mandate",
    body: "Payer sets amount, corridor, deadline, and optional agent spending limits. Funds move into on-chain escrow in tUSD8.",
  },
  {
    step: "02",
    title: "Bonded operator",
    body: "A registered operator with staked collateral accepts the job and executes the local-currency payout through approved rails.",
  },
  {
    step: "03",
    title: "Attested receipt",
    body: "A rail attester submits a signed receipt proving delivery. The contract verifies the signer and one-time settlement rules.",
  },
  {
    step: "04",
    title: "Release or refund",
    body: "After confirmation (or challenge window), funds release to the operator or refund the payer—never twice, never to the wrong intent.",
  },
] as const;

const guarantees = [
  {
    title: "Escrow-first",
    body: "Value is held on QDay Aevum until conditions are met. No off-chain promises as the source of truth.",
  },
  {
    title: "Mandate-aware agents",
    body: "Agent-initiated payments are bounded by on-chain spending rules, expiries, and revocation.",
  },
  {
    title: "Operator accountability",
    body: "Operators stake bond; failed or fraudulent fulfillment can trigger penalties defined by policy.",
  },
  {
    title: "Receipt integrity",
    body: "Only authorized attestations for the exact intent can settle—wrong signer, wrong intent, or replay is rejected.",
  },
] as const;

const rails = [
  "Bank transfer (simulated in MVP)",
  "Mobile money (planned)",
  "Agent cash-out (planned)",
] as const;

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[#e6e4de] bg-[#f6f5f2]/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1a1916] text-sm font-semibold tracking-tight text-[#f6f5f2]"
              aria-hidden
            >
              F
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-[family-name:var(--font-dm-sans)] text-lg font-semibold tracking-tight text-[#1a1916]">
                FULFIL
              </span>
              <span className="mt-1 text-[11px] uppercase tracking-[0.18em] text-[#6b6860]">
                Settlement protocol
              </span>
            </div>
          </div>
          <nav className="hidden items-center gap-8 text-sm text-[#4a4840] md:flex">
            <a className="transition hover:text-[#1a1916]" href="#how-it-works">
              How it works
            </a>
            <a className="transition hover:text-[#1a1916]" href="#guarantees">
              Guarantees
            </a>
            <a className="transition hover:text-[#1a1916]" href="#stack">
              Stack
            </a>
          </nav>
          <a
            className="rounded-full border border-[#1a1916] px-4 py-2 text-sm font-medium text-[#1a1916] transition hover:bg-[#1a1916] hover:text-[#f6f5f2]"
            href="https://github.com/"
          >
            Documentation
          </a>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto w-full max-w-6xl px-6 pb-20 pt-16 md:pb-28 md:pt-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-7">
              <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs uppercase tracking-[0.2em] text-[#6b6860]">
                QDay Aevum · Stablecoin rails → local payout
              </p>
              <h1 className="mt-6 max-w-2xl font-[family-name:var(--font-dm-sans)] text-4xl font-semibold leading-[1.1] tracking-tight text-[#1a1916] md:text-5xl lg:text-6xl">
                Pay in stablecoins.
                <br />
                <span className="text-[#4a4840]">Deliver in local currency.</span>
                <br />
                Verify before release.
              </h1>
              <p className="mt-8 max-w-xl text-lg leading-relaxed text-[#4a4840]">
                FULFIL is a settlement protocol that holds funds in on-chain escrow, routes
                fulfillment to bonded operators, and releases payment only when an authorized
                rail attestation proves delivery.
              </p>
              <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
                <a
                  href="#how-it-works"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#1a1916] px-8 text-sm font-medium text-[#f6f5f2] transition hover:bg-[#2d2b26]"
                >
                  See how it works
                </a>
                <a
                  href="#stack"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-[#c9c6bd] px-8 text-sm font-medium text-[#1a1916] transition hover:border-[#1a1916]"
                >
                  Technical overview
                </a>
              </div>
              <p className="mt-10 max-w-lg font-[family-name:var(--font-jetbrains-mono)] text-xs leading-relaxed text-[#6b6860]">
                Chain cannot see bank ledgers directly. Attesters and rail integrations are
                explicit trust assumptions—documented, not hidden.
              </p>
            </div>
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#e0ded7] bg-white p-8 shadow-[0_1px_0_0_rgba(0,0,0,0.04)]">
                <p className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] uppercase tracking-[0.2em] text-[#6b6860]">
                  Settlement at a glance
                </p>
                <dl className="mt-8 space-y-6">
                  <div className="border-b border-[#eceae4] pb-6">
                    <dt className="text-xs font-medium uppercase tracking-wide text-[#6b6860]">
                      Asset (MVP)
                    </dt>
                    <dd className="mt-2 font-[family-name:var(--font-dm-sans)] text-xl font-medium text-[#1a1916]">
                      tUSD8 escrow
                    </dd>
                  </div>
                  <div className="border-b border-[#eceae4] pb-6">
                    <dt className="text-xs font-medium uppercase tracking-wide text-[#6b6860]">
                      Settlement signal
                    </dt>
                    <dd className="mt-2 font-[family-name:var(--font-dm-sans)] text-xl font-medium text-[#1a1916]">
                      Authorized rail receipt
                    </dd>
                  </div>
                  <div className="border-b border-[#eceae4] pb-6">
                    <dt className="text-xs font-medium uppercase tracking-wide text-[#6b6860]">
                      Disputes
                    </dt>
                    <dd className="mt-2 font-[family-name:var(--font-dm-sans)] text-xl font-medium text-[#1a1916]">
                      Challenge window + policy
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-[#6b6860]">
                      Privacy
                    </dt>
                    <dd className="mt-2 text-sm leading-relaxed text-[#4a4840]">
                      Raw bank details stay off-chain; only commitments and hashes where required.
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="border-t border-[#e6e4de] bg-white py-20 md:py-28"
        >
          <div className="mx-auto w-full max-w-6xl px-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs uppercase tracking-[0.2em] text-[#6b6860]">
                  How it works
                </p>
                <h2 className="mt-3 font-[family-name:var(--font-dm-sans)] text-3xl font-semibold tracking-tight text-[#1a1916] md:text-4xl">
                  Four steps from intent to finality
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#4a4840]">
                Built for businesses, payers, and agents that need predictable, auditable
                cross-border-style payouts without giving up on-chain guarantees.
              </p>
            </div>
            <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-[#e6e4de] bg-[#e6e4de] md:grid-cols-2 lg:grid-cols-4">
              {flowSteps.map((item) => (
                <div key={item.step} className="bg-[#f6f5f2] p-8">
                  <span className="font-[family-name:var(--font-jetbrains-mono)] text-xs text-[#6b6860]">
                    {item.step}
                  </span>
                  <h3 className="mt-4 font-[family-name:var(--font-dm-sans)] text-lg font-semibold text-[#1a1916]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#4a4840]">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="guarantees" className="py-20 md:py-28">
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs uppercase tracking-[0.2em] text-[#6b6860]">
              Guarantees
            </p>
            <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-dm-sans)] text-3xl font-semibold tracking-tight text-[#1a1916] md:text-4xl">
              Designed for adversarial, real-world payouts
            </h2>
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {guarantees.map((g) => (
                <div
                  key={g.title}
                  className="rounded-2xl border border-[#e0ded7] bg-white p-8"
                >
                  <h3 className="font-[family-name:var(--font-dm-sans)] text-lg font-semibold text-[#1a1916]">
                    {g.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#4a4840]">{g.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="stack" className="border-t border-[#e6e4de] bg-white py-20 md:py-28">
          <div className="mx-auto w-full max-w-6xl px-6">
            <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
              <div>
                <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs uppercase tracking-[0.2em] text-[#6b6860]">
                  Architecture (MVP)
                </p>
                <h2 className="mt-3 font-[family-name:var(--font-dm-sans)] text-3xl font-semibold tracking-tight text-[#1a1916]">
                  On-chain truth, off-chain execution
                </h2>
                <p className="mt-6 text-sm leading-relaxed text-[#4a4840]">
                  Smart contracts enforce escrow, mandates, bonds, receipt verification, and
                  terminal state transitions. Off-chain services handle invoice parsing,
                  corridor discovery, operator workflows, and secure handling of payout
                  credentials.
                </p>
                <ul className="mt-8 space-y-3 text-sm text-[#4a4840]">
                  <li className="flex gap-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1a1916]" />
                    FulfilEscrow on QDay Aevum: intents, settlement, refunds, disputes
                  </li>
                  <li className="flex gap-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1a1916]" />
                    Authorized rail attester signs receipts; contract verifies and consumes once
                  </li>
                  <li className="flex gap-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1a1916]" />
                    Indexing and notifications via off-chain API layer
                  </li>
                </ul>
              </div>
              <div className="rounded-2xl border border-[#e0ded7] bg-[#f6f5f2] p-8 md:p-10">
                <p className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] uppercase tracking-[0.2em] text-[#6b6860]">
                  Supported rails (directional)
                </p>
                <ul className="mt-6 space-y-4">
                  {rails.map((r) => (
                    <li
                      key={r}
                      className="flex items-center justify-between border-b border-[#e0ded7] pb-4 text-sm text-[#1a1916] last:border-0 last:pb-0"
                    >
                      {r}
                      <span className="font-[family-name:var(--font-jetbrains-mono)] text-[10px] uppercase tracking-wider text-[#6b6860]">
                        Roadmap
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-10 rounded-xl border border-[#d8d6cf] bg-white p-6">
                  <p className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] uppercase tracking-[0.2em] text-[#6b6860]">
                    Build target
                  </p>
                  <p className="mt-3 text-sm font-medium text-[#1a1916]">
                    QDay Aevum Builder Challenge #1
                  </p>
                  <p className="mt-1 text-sm text-[#4a4840]">Network: QDay Aevum Testnet</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 py-20 md:py-28">
          <div className="rounded-3xl bg-[#1a1916] px-8 py-16 text-[#f6f5f2] md:px-16 md:py-20">
            <div className="max-w-2xl">
              <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs uppercase tracking-[0.2em] text-[#a8a59c]">
                Get started
              </p>
              <h2 className="mt-4 font-[family-name:var(--font-dm-sans)] text-3xl font-semibold tracking-tight md:text-4xl">
                Run the stack locally
              </h2>
              <p className="mt-6 text-base leading-relaxed text-[#c9c6bd]">
                Contracts with Foundry, the web app with Next.js, and the API stub for off-chain
                services. Wire RPCs and attester keys via environment variables when you move
                beyond scaffolding.
              </p>
              <div className="mt-10 flex flex-wrap gap-4">
                <code className="rounded-lg border border-[#3d3b35] bg-[#252420] px-4 py-2 font-[family-name:var(--font-jetbrains-mono)] text-xs text-[#e8e6df]">
                  cd contracts && forge test
                </code>
                <code className="rounded-lg border border-[#3d3b35] bg-[#252420] px-4 py-2 font-[family-name:var(--font-jetbrains-mono)] text-xs text-[#e8e6df]">
                  cd web && npm run dev
                </code>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e6e4de] bg-[#f6f5f2]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1a1916] text-xs font-semibold text-[#f6f5f2]"
              aria-hidden
            >
              F
            </span>
            <span className="text-sm text-[#4a4840]">FULFIL — settlement protocol</span>
          </div>
          <p className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] uppercase tracking-[0.15em] text-[#6b6860]">
            Documentation and specs in repository
          </p>
        </div>
      </footer>
    </div>
  );
}
