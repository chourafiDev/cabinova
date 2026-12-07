import path from "node:path";
import type { NextConfig } from "next";

// Browser hardening for every page.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

// The public site at cabinova.ma: presentation, offers, contact. Each
// cabinet's app lives at <subdomain>.cabinova.ma (clinic-web).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Docker image only: a self-contained server that also traces the workspace packages.
  ...(process.env.NEXT_OUTPUT === "standalone" && {
    output: "standalone" as const,
    outputFileTracingRoot: path.join(process.cwd(), "../.."),
  }),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
