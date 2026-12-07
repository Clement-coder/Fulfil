import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "FULFIL — Stablecoin to local currency settlement",
  description:
    "Pay in stablecoins. Deliver in local currency. Verify before release. Escrowed settlement with attested rail receipts on QDay Aevum.",
  openGraph: {
    title: "FULFIL",
    description:
      "Global stablecoin-to-local-currency settlement protocol. Escrow, mandates, bonded operators, and verified release.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#f6f5f2] text-[#1a1916] antialiased">
        {children}
      </body>
    </html>
  );
}
