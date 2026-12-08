import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  ...(process.platform === "win32"
    ? {
        experimental: {
          // Avoids loopback IPC EACCES errors on Windows during Turbopack PostCSS builds
          turbopackPluginRuntimeStrategy: "workerThreads" as const,
        },
      }
    : {}),
};

export default nextConfig;
