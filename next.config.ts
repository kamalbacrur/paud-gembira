import os from "node:os";
import type { NextConfig } from "next";

function getLocalNetworkHosts(): string[] {
  const hosts = new Set<string>(["127.0.0.1", "0.0.0.0"]);
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === "IPv4" && !net.internal && net.address) {
        hosts.add(net.address);
      }
    }
  }
  return Array.from(hosts);
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: [
    ...getLocalNetworkHosts(),
    "**.trycloudflare.com",
    "**.ngrok-free.app",
  ],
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
