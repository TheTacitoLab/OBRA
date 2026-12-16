import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: the site builds to /out as plain HTML/CSS/JS.
  output: "export",
  trailingSlash: true,
  // The Studio's private preview page (app/insights/preview/page.sanity.tsx)
  // is compiled only while the Studio is switched on (INSIGHTS_SOURCE=sanity).
  // Switched off, the default, the route and its script are not in the build.
  pageExtensions: ["tsx", "ts", "jsx", "js", ...(process.env.INSIGHTS_SOURCE === "sanity" ? ["sanity.tsx"] : [])],
  env: {
    // Netlify's deploy context at build time ("production", "branch-deploy",
    // "deploy-preview"; empty locally). Branch and preview deploys (staging)
    // never load analytics: see lib/consent.ts.
    NEXT_PUBLIC_DEPLOY_CONTEXT: process.env.CONTEXT ?? "",
  },
  images: {
    // Required for `output: 'export'` - no on-demand image optimization server.
    unoptimized: true,
  },
};

export default nextConfig;
