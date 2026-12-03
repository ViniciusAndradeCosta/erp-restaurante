import type { MetadataRoute } from "next";

/** Permite instalar o painel no celular (necessário para receber alertas no iPhone). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Comanda ERP",
    short_name: "Comanda",
    description: "Gestão para restaurantes",
    start_url: "/app",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#1c1917",
    icons: [
      { src: "/icon", sizes: "192x192", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
