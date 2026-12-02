import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents (and partialPrefetching, which needs it) stay OFF: the Cloudflare adapter does not support
  // them yet, and with them on, pages hang in Cloudflare's runtime. Re-test with `npm run cf:preview` before enabling.
  // Demo mode on Vercel reads the fictional sample in demo-data/ at runtime, so ship it with the server functions.
  // (Vercel only: the Cloudflare build stays small.)
  ...(process.env.VERCEL ? { outputFileTracingIncludes: { "/**": ["./demo-data/**/*"] } } : {}),

  turbopack: {
    // Pin the project root (a stray package-lock.json higher up confuses root detection).
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // One site, two experiences:
  //   /              Bakwena Group (static pages in public/: index.html, farming.html, …)
  //   /geyfsp/...    GEYFSP programme, application form and admin (app/geyfsp)
  // On Cloudflare, the static pages are served straight from the assets (clean URLs built in);
  // these rewrites give the same clean URLs in `next dev` / `next start`.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/index.html" },
        { source: "/capital-projects", destination: "/capital-projects.html" },
        { source: "/media-events", destination: "/media-events.html" },
        { source: "/farming", destination: "/farming.html" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },

  // Bakwena images, CSS and JS: cached by browsers and the CDN. CSS/JS links carry ?v=N, so bump N after editing them.
  async headers() {
    return [
      {
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },

  // Old programme addresses (before the merge) keep working.
  async redirects() {
    return [
      { source: "/apply", destination: "/geyfsp/apply", permanent: false },
      { source: "/admin", destination: "/geyfsp/admin", permanent: false },
      { source: "/admin/:path*", destination: "/geyfsp/admin/:path*", permanent: false },
    ];
  },
};

export default nextConfig;
