import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // defuddle/node는 ESM 전용이고 jsdom과 함께 Node에서 직접 실행해야 한다.
  serverExternalPackages: ["defuddle", "jsdom"],
};

export default nextConfig;
