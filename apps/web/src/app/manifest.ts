import type { MetadataRoute } from "next";
import { EN_LANGUAGE, t } from "../lib/i18n";
import palette from "../lib/pwa/palette.json";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: t("productName"),
    short_name: t("productName"),
    lang: EN_LANGUAGE,
    start_url: "/login",
    scope: "/",
    display: "standalone",
    background_color: palette.light.background,
    theme_color: palette.light.background,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
