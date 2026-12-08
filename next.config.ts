import type { NextConfig } from "next";
import { ACTION_BODY_LIMIT } from "./src/lib/uploadLimits.ts";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Next.js allows 1 MB per server action by default, too small for a photo upload.
      // Raised to fit the photo limits in src/lib/uploadLimits.ts, and kept under Vercel's
      // 4.5 MB cap on function request bodies.
      bodySizeLimit: ACTION_BODY_LIMIT,
    },
  },
};

export default nextConfig;
