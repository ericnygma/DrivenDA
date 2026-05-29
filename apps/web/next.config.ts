import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@driven/shared", "@driven/ui"]
};

export default nextConfig;
