import { JetBrains_Mono, Sora, Unbounded } from "next/font/google";

/* One type system for the landing page and the app:
   Unbounded for display headings, Sora for body text, JetBrains Mono for labels. */
export const display = Unbounded({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-unbounded",
  display: "swap",
});

export const body = Sora({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-sora",
  display: "swap",
});

export const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});
