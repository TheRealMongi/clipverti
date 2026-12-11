import type { Metadata } from "next";
import { Google_Sans, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { t } from "../lib/i18n/en";
import { ThemeProvider } from "../components/theme/ThemeProvider";
import { TooltipProvider } from "../components/ui/tooltip";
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
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${googleSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script id="appearance">
          {INITIAL_THEME_SCRIPT}
        </script>
      </head>
      <body>
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
