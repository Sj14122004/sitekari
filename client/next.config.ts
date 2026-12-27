import type { NextConfig } from "next";

/** Set by client/Dockerfile. There the load balancer compresses with Brotli, so Next.js leaves that to it. */
const inDocker = process.env.BUILD_STANDALONE === "true";

/**
 * On Vercel the browser asks this website for /api, and API_ORIGIN (the address of the hosted Express API) answers.
 * One address for both means that the login cookie also works in browsers that block other sites' cookies.
 */
const onVercel = Boolean(process.env.VERCEL), apiOrigin = process.env.API_ORIGIN?.replace(/\/$/, "");
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(inDocker && { output: "standalone", compress: false }),
  ...(onVercel && { env: { NEXT_PUBLIC_API_URL: "", NEXT_PUBLIC_SITE_URL: siteUrl } }),
  rewrites: async () => (apiOrigin ? [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }] : []),
  headers: async () => [
    { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] },
    { source: "/:file(.*\\.webp)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
};

export default nextConfig;
