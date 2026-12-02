import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PlayRound",
    short_name: "PlayRound",
    description: "Seu jogo da semana, organizado do convite ao ranking.",
    start_url: "/",
    display: "standalone",
    background_color: "#0A0A0B",
    theme_color: "#C2410C",
    lang: "pt-BR",
    icons: [
      { src: "/icone/192", sizes: "192x192", type: "image/png" },
      { src: "/icone/512", sizes: "512x512", type: "image/png" },
      { src: "/icone/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
