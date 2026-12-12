import type { NextConfig } from "next";

/** Backend base URL, read only from .env, e.g. API_URL=http://localhost:5000/api/v1 (see .env.example). */
const API_URL = process.env.API_URL?.trim().replace(/\/+$/, "");
if (!API_URL) throw new Error("Missing API_URL in frontend/bookstore/.env (see .env.example)");

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  // The browser calls the API same-origin through /api/v1, so no CORS setup is needed.
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_URL}/:path*` }];
  },
  experimental: {
    agentFeedback: true,
    // proxy.ts runs on /api/v1, which buffers request bodies and cuts them off at this size.
    // Uploads go up to 10MB, plus the multipart wrapping.
    proxyClientMaxBodySize: "12mb",
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
