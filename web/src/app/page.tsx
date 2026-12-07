import type { Metadata } from "next";
import Landing from "@/components/landing/Landing";

const description =
  "Pay in stablecoins. Deliver in local currency. Verify before release. Escrow-backed settlement on QDay Aevum.";

export const metadata: Metadata = {
  title: "Fulfil: Verified Stablecoin Payouts",
  description,
  openGraph: {
    title: "Fulfil: Verified Stablecoin Payouts",
    description,
    type: "website",
  },
};

export default function Home() {
  return <Landing />;
}
