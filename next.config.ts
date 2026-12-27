import type { NextConfig } from "next";

// BUILD_DIR opsional: dipakai untuk build verifikasi lokal agar tidak bentrok
// dengan dev server yang sedang berjalan. Di Vercel tetap memakai ".next".
const nextConfig: NextConfig = {
  distDir: process.env.BUILD_DIR || ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    config.resolve.alias.encoding = false;
    return config;
  },
};

export default nextConfig;
