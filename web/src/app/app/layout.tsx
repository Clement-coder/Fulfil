import type { Metadata } from "next";
import type { ReactNode } from "react";
import Providers from "@/components/app/Providers";
import AppShell from "@/components/app/AppShell";

export const metadata: Metadata = {
  description: "Lock tUSD8 in escrow, deliver naira over a simulated rail, release on a verified receipt. QDay Aevum Testnet.",
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <AppShell>{children}</AppShell>
    </Providers>
  );
}
