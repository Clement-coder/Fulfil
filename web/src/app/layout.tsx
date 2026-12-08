import type { Metadata, Viewport } from "next";
import { body, display, mono } from "./fonts";
import { SIDEBAR_SCRIPT } from "@/lib/sidebar-state";
import "./globals.css";

/**
 * Absolute origin for link previews (og:image must be a full URL).
 * Set NEXT_PUBLIC_SITE_URL to the production domain; on Vercel the project URL is used.
 */
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const description = "Pay in stablecoins. Deliver local currency. Escrow-backed payouts, released only after the payment is verified.";

// The link-preview image is app/opengraph-image.png (+ .alt.txt); Next adds the og:image tags for every route.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Fulfil: Verified Stablecoin Payouts", template: "%s · Fulfil" },
  description,
  applicationName: "Fulfil",
  openGraph: {
    type: "website",
    siteName: "Fulfil",
    title: "Fulfil: Verified Stablecoin Payouts",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Fulfil: Verified Stablecoin Payouts",
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: SIDEBAR_SCRIPT may add data-sidebar to <html> before React loads
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-black font-sans text-white antialiased">{children}</body>
    </html>
  );
}
