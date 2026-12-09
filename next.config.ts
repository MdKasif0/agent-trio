import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // The Docker image (Google Cloud Run) runs Next's minimal standalone server; Netlify uses its own adapter.
  ...(process.env.NEXT_STANDALONE ? { output: "standalone" as const } : {}),
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders(isDev) },
      // Agent answers are per request: never cached by browsers or proxies.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  partialPrefetching: true,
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
