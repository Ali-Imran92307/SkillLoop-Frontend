import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["socket.io-client"],
  experimental: { cpus: 2 },
};
export default config;
