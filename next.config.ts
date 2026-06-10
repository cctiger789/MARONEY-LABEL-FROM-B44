import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Silence turbopack root warning when parent directories have lockfiles
  // (common in this workspace environment)
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
