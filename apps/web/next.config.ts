import type { NextConfig } from "next";

// Where the Next.js server should forward /api/* requests. In Docker this must
// be the `backend` service — 127.0.0.1 inside the web container is the web
// container itself, which is why `docker compose up` used to fail.
//
// `next build` bakes rewrites into the route manifest, so for `next start` the
// variable has to be present at build time (the Dockerfile passes it as a build
// arg); `next dev` reads it when the dev server starts.
const backendUrl = (process.env.BACKEND_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
