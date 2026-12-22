import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ReelStory",
    short_name: "ReelStory",
    description:
      "Turn your Letterboxd diary into cinematic story cards. Local-first, no watermarks.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F2EA",
    theme_color: "#F6F2EA",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
    share_target: {
      action: "/share",
      method: "GET",
      params: {
        url: "url",
        text: "text",
      },
    },
  };
}
