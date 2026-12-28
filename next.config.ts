import type { NextConfig } from "next";
const config: NextConfig = {
  ...(process.env.SKILLLOOP_STANDALONE === "1"
    ? { output: "standalone" as const }
    : {}),
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["socket.io-client"],
  experimental: { cpus: 2 },
};
export default config;
