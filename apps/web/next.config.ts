import type { NextConfig } from "next";
import path from "path";
import {
  LEGACY_EDITOR_PATH,
  LEGACY_EDITOR_REDIRECT,
} from "./src/lib/legacy-editor-route";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  async redirects() {
    return [
      {
        source: LEGACY_EDITOR_PATH,
        destination: LEGACY_EDITOR_REDIRECT,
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
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "image.tmdb.org",
      },
      {
        protocol: "https",
        hostname: "a.ltrbxd.com",
      },
    ],
  },
};

export default nextConfig;
