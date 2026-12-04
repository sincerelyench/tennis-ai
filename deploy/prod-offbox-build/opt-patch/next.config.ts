import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/tennis",
  // mediabunny is loaded via dynamic import() in lib/trim-file.ts — do not
  // put it in transpilePackages (keeps the cold Turbopack/webpack graph smaller).
  experimental: {
    proxyClientMaxBodySize: "400mb",
    serverActions: {
      bodySizeLimit: "400mb",
    },
  },
};

export default nextConfig;
