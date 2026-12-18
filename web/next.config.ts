import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Shelf photos are sent to a Server Action for AI scanning.
    serverActions: { bodySizeLimit: "10mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
