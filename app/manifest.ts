import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AgriSphere — Digital Farming Companion",
    short_name: "AgriSphere",
    description:
      "Visual-first global farming companion supporting Telugu, English, live Open-Meteo weather, soil intelligence, and real farm boundaries.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f6",
    theme_color: "#1e4d36",
    icons: [
      {
        src: "/images/hero-farm.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
