import { t } from "../../lib/i18n/en";
import { Button } from "../ui/button";

export function Brand({ href }: { href: `/${string}` }) {
  return (
    <Button asChild variant="ghost" className="shell-brand">
      <a href={href} aria-label={t("shellHome")}>
        {/* biome-ignore lint/performance/noImgElement: fixed-size local SVG needs no raster optimization. */}
        <img src="/brand/clipverti-mark.svg" width={30} height={30} alt="" />
        <span>{t("productName")}</span>
      </a>
    </Button>
  );
}
