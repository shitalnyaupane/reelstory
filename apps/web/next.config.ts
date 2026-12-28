import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  async redirects() {
    return [
      {
        source: "/create",
        destination: "/#story-studio",
        permanent: false,
      },
    ];
  },
  transpilePackages: [
    "@reelstory/api-client",
    "@reelstory/ui-tokens",
    "@reelstory/validation",
    "@reelstory/profile-import",
    "@reelstory/movie-providers",
    "@reelstory/storage",
    "@reelstory/templates",
    "@reelstory/renderer",
    "@reelstory/export",
  ],
  images: {
    minimumCacheTTL: 604800,
    deviceSizes: [384, 640],
    imageSizes: [150, 196, 256],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
      },
    ],
  },
};

export default nextConfig;
