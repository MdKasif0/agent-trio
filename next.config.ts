import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Docker image (Google Cloud Run) runs Next's minimal standalone server; Netlify uses its own adapter.
  ...(process.env.NEXT_STANDALONE ? { output: "standalone" as const } : {}),
  cacheComponents: true,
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
