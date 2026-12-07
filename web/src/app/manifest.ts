import type { MetadataRoute } from "next";

/** Web app manifest: name, colours and the Fulfil logo for home screens. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fulfil",
    short_name: "Fulfil",
    description: "Pay in stablecoins. Deliver local currency. Released only after the payment is verified.",
    start_url: "/app",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
