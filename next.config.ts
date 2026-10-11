import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Item pictures are uploaded through a server action (5 MB limit enforced in code).
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
