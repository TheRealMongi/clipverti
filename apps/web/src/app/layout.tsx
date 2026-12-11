import type { Metadata, Viewport } from "next";
import { Google_Sans, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { PwaProvider } from "../components/pwa/PwaProvider";
import { ThemeProvider } from "../components/theme/ThemeProvider";
import { TooltipProvider } from "../components/ui/tooltip";
import { EN_LANGUAGE, t } from "../lib/i18n";
import palette from "../lib/pwa/palette.json";
import { INITIAL_THEME_SCRIPT } from "../lib/theme";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
const googleSans = Google_Sans({
  subsets: ["latin"],
  variable: "--font-google-sans",
  display: "swap",
});
export const metadata: Metadata = {
  title: t("productName"),
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    title: t("productName"),
    statusBarStyle: "default",
  },
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: palette.light.background },
    { media: "(prefers-color-scheme: dark)", color: palette.dark.background },
  ],
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang={EN_LANGUAGE}
      className={`${inter.variable} ${googleSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script id="appearance">{INITIAL_THEME_SCRIPT}</script>
      </head>
      <body>
        <ThemeProvider>
          <PwaProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
