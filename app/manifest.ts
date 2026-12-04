import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Эхо Пустоты",
    short_name: "Эхо Пустоты",
    description: "Официальный сайт Minecraft-проекта «Эхо Пустоты»",
    start_url: "/",
    display: "standalone",
    background_color: "#040408",
    theme_color: "#040408",
    lang: "ru",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
