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

App runs at http://localhost:3000 (default).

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
