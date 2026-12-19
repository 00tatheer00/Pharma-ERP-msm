import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Smart Pharmacy Management System",
    short_name: "Smart Pharmacy",
    description: "Pharmacy stock, point of sale, expiry alerts, reports and AI shelf scanning.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f6f8fa",
    theme_color: "#0f172a",
    categories: ["business", "medical", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New sale", url: "/pos", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Expiry alerts", url: "/expiry", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Medicines", url: "/medicines", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
