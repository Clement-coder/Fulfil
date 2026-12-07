# FULFIL

Global stablecoin-to-local-currency settlement protocol (MVP scaffold).

## Stack

- Smart contracts: Foundry (`contracts/`)
- Web app: Next.js (App Router, TypeScript, Tailwind CSS) (`web/`)
- API/services: Node/TypeScript service stub (`api/`) — implement payer/operator agents + off-chain flows per product docs

## Repository layout

```
.
├── contracts/        # Foundry project (FulfilEscrow, tests, scripts)
├── web/              # Next.js frontend
├── api/              # Off-chain API/services (stub)
└── docs/             # Notes, specs, diagrams (optional)
```

## Prerequisites

- [Foundry](https://book.getfoundry.sh/) (`forge`, `cast`, `anvil`)
- Node.js 20+ and npm

## Quickstart

### Contracts (Foundry)

```bash
cd contracts
forge install
forge test
```

Configure RPCs and keys via environment variables as needed (see `contracts/foundry.toml`).

### Web (Next.js)

```bash
cd web
npm install
npm run dev
```

App runs at http://localhost:3000 (default). The landing page is `/`, the app is `/app`.

Checks (they also run with `pnpm <script>`):

```bash
npm run lint
npm run typecheck
npm test
```

Set `NEXT_PUBLIC_DEMO=1` to enable the 3-minute demo deadline preset.

### API (stub)

```bash
cd api
npm install
npm run dev
```

## Environment

Copy example env files when you add them (e.g. `.env.example`) and do not commit secrets. On-chain and off-chain flows should follow the invariants and trust boundaries described in the product/engineering documentation.

## Notes

- This repo is scaffolded for the QDay Aevum Builder Challenge target; adjust networks and attester assumptions as you implement.

## Frontend

The web app (`web/`) is built for Phase 1: the FulfilEscrow contract is not deployed yet, so every screen runs against a **mock client** behind a clean interface. Wallet connection and the tUSD8 / tQDAY balances are real (QDay Aevum Testnet, chain 44005); escrow, operators, receipts and bank payouts are simulated.

### Layout

```
web/src/
  app/page.tsx                    landing page (components/landing)
  app/app/                        the app: dashboard, pay, pay/invoice, intents/[id], operator, settings
  components/app/                 app shell, screens, timeline, bank lookup
  components/ui/                  shared UI kit (buttons, fields, badges, TxLink, ConfirmDialog, …)
  lib/chain.ts                    Aevum chain + tUSD8 constants
  lib/fulfil/types.ts             Intent, IntentState, Mandate, Operator, Receipt, Quote
  lib/fulfil/client.ts            FulfilClient interface
  lib/fulfil/mock-client.ts       MockFulfilClient (localStorage-backed)
  lib/fulfil/react.tsx            React bindings: queries, actions, balances
  lib/rail/simulated-bank.ts      simulated bank directory, beneficiaries, payouts
  lib/rail/attester.ts            mock attester (EIP-712 receipts)
  lib/agent/invoice.ts            parseInvoice() + deterministic policy checks
  lib/validation/*.ts             zod schemas shared by every form
```

### The mock client

`MockFulfilClient` implements `FulfilClient` and enforces the rules the contract will:

- Intent states only move forward: `Open → Matched → ProofSubmitted → Released`, `Open → Cancelled`, `Matched → Refunded`. Terminal states never change.
- Accepting reserves bond equal to the intent amount; withdrawals can only use unreserved bond.
- Receipts are real EIP-712 signatures from a mock attester key. Submission checks the signer, replay, then `intentId`, `amount`, `currency`, `rail` and `beneficiaryHash`.
- Refunds after the deadline take a 10% bond penalty. The challenge window is 60 seconds.
- Agent payments (`createIntentFor`) check the owner's mandate: revoked, expiry, rail, per-payment cap and a rolling 24 h daily cap.

Failures throw a typed `FulfilError` whose code matches the planned revert reason (`InvalidState`, `DeadlinePassed`, `InsufficientBond`, `ReceiptMismatch(field)`, `ReceiptReplayed`, `WrongAttester`, `MandateExpired`, `MandateRevoked`, `PerPaymentCapExceeded`, `DailyCapExceeded`, `RailNotAllowed`, `ReservedBondLocked`, plus `NotFound`, `NotAuthorized`, `MandateNotFound`, `InsufficientAllowance`, `InvalidInput`). State lives in `localStorage` (`fulfil.mock.v1`, `fulfil.simbank.v1`), so it survives reloads and syncs across tabs. Clear those keys to reset the demo.

Every mock transaction hash is labelled "mock" in the UI and never links to the explorer. Raw bank details live only in the simulated bank layer; intents carry `beneficiaryHash = keccak256(salt ‖ bankCode ‖ accountNumber)` and `verifiedNameHash`, and lists only ever show `•••• 1234`.

### Plugging in the real client

1. Implement `FulfilClient` in `lib/fulfil/chain-client.ts` with viem/wagmi. Send every write with `type: "legacy"` (`TX_TYPE` in `lib/chain.ts`), and decode contract reverts into the same `FulfilError` codes.
2. Construct it in `FulfilProvider` (`lib/fulfil/react.tsx`) instead of `MockFulfilClient`. Screens only use `useFulfil()`, so they don't change.
3. Point the attester at the deployed contract's EIP-712 domain (add `verifyingContract` to `RECEIPT_DOMAIN`).
4. The Demo tools drawer and the in-browser agent use mock-only helpers (`useMockTools`); remove or gate them for the chain client.

### Decisions and simplifications

- Wallet only, no accounts. The role chosen on first connect ("paying" / "operator") is stored per address in `localStorage` and only changes what the app shows first.
- `FulfilClient` adds three calls the flows need: `approveTusd8`/`allowance` for the Approve step and `listMandates` for Settings.
- Quotes are deterministic in Phase 1: ₦1,580.00 per tUSD8, 0.8% operator fee (minimum 0.10 tUSD8), valid for 60 s.
- Mock flows don't move real tUSD8. "Available to lock" is the real balance minus tUSD8 held in active mock intents and mock bond.
- `confirmDelivery` releases immediately; `release` is for anyone once the challenge window ends.
- In Phase 1 the AI agent runs in the browser: the invoice page acts as the mandate's agent address when it calls `createIntentFor`. `parseInvoice` is heuristic; swap `heuristicParser` for an LLM that returns the same shape. The injection screen and policy checks stay deterministic either way.
- Agent payments use a fixed 1 h deadline.
- The landing page's waitlist form validates the email but does not store it yet.
- The app uses the landing page's type system (Unbounded, Sora, JetBrains Mono) and tokens so both share one look.
