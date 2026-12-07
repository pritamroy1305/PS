import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  experimental: {
    // Avoids loopback IPC EACCES errors on Windows during Turbopack PostCSS builds
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
};

export default nextConfig;
