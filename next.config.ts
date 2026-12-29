import type { NextConfig } from "next";

const isPages = process.env.GITHUB_PAGES === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  cacheComponents: !isPages,
  partialPrefetching: !isPages,
  ...(isPages
    ? {
        output: "export" as const,
        images: { unoptimized: true },
        trailingSlash: true,
        basePath: basePath || undefined,
      }
    : {}),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(!isPages
    ? {
        async headers() {
          // COEP breaks Next.js HMR in `next dev`. Production isolates for WASM threads.
          if (process.env.NODE_ENV !== "production") return [];
          return [
            {
              source: "/:path*",
              headers: [
                { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
                { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
                { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
              ],
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
