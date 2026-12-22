import type { MetadataRoute } from "next";

/** Lets people add Compete to their Home Screen (iPhones need that for notifications). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Compete",
    short_name: "Compete",
    description: "Track your daily routines and compete with friends.",
    start_url: "/today",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#faf8f5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
