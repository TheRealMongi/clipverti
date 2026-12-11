"use client";
import { Download, RefreshCw, Share, Smartphone, X } from "lucide-react";
import { useRef, useState } from "react";
import { t } from "../../lib/i18n/en";
import { Alert, AlertDescription } from "../ui/alert";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "../ui/drawer";
import { usePwa } from "./PwaProvider";

function Mark() {
  return (
    <>
      {/* biome-ignore lint/performance/noImgElement: fixed-size local SVG needs no raster optimization. */}
      <img
        className="pwa-mark"
        src="/brand/clipverti-mark.svg"
        alt=""
        width={48}
        height={48}
      />
    </>
  );
}
function Steps({ ios }: { ios: boolean }) {
  const steps = ios
    ? [
        { title: t("pwaSafari"), detail: t("pwaSafariDetail") },
        { title: t("pwaShare"), detail: t("pwaShareDetail"), share: true },
        { title: t("pwaAddHome"), detail: t("pwaAddHomeDetail") },
        { title: t("pwaAdd"), detail: t("pwaAddDetail") },
      ]
    : [
        { title: t("pwaMenu"), detail: t("pwaMenuDetail") },
        { title: t("pwaFind"), detail: t("pwaFindDetail") },
        { title: t("pwaFollow"), detail: t("pwaFollowDetail") },
      ];
  return (
    <>
      <ol className="pwa-steps">
        {steps.map((step) => (
          <li key={step.title}>
            <div>
              <strong>
                {"share" in step && step.share && <Share aria-hidden="true" />}
                {step.title}
              </strong>
              <p>{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      {!ios && <p className="pwa-manual-note">{t("pwaManualNote")}</p>}
    </>
  );
}
export function InstallPrompt() {
  const pwa = usePwa();
  const [guide, setGuide] = useState<"dialog" | "drawer" | null>(null),
    [dismissed, setDismissed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = pwa.ios ? t("pwaGuideIos") : t("pwaGuideGeneral");
  const description = pwa.ios
    ? t("pwaGuideIosIntro")
    : t("pwaGuideGeneralIntro");
  const close = () => setGuide(null);
  const returnFocus = (event: Event) => {
    event.preventDefault();
    trigger.current?.focus();
  };
  if (!pwa.ready) return null;
  return (
    <div className="pwa-account-stack">
      {!pwa.installed && (
        <Card className="pwa-install-card">
          <CardContent>
            <Mark />
            <h2 className="pwa-card-title">
              {pwa.ios ? t("pwaIosTitle") : t("pwaInstallTitle")}
            </h2>
            <p className="pwa-copy">
              {pwa.ios ? t("pwaIosCopy") : t("pwaInstallCopy")}
            </p>
            {pwa.phase === "error" && (
              <Alert className="pwa-error">
                <AlertDescription role="status">
                  {t("pwaError")}
                </AlertDescription>
              </Alert>
            )}
            <Button
              ref={trigger}
              className="pwa-action"
              disabled={pwa.phase === "opening"}
              onClick={() => {
                if (pwa.available && !pwa.ios) void pwa.begin();
                else
                  setGuide(
                    matchMedia("(max-width: 63.999rem)").matches
                      ? "drawer"
                      : "dialog",
                  );
              }}
            >
              {pwa.ios ? (
                <Smartphone aria-hidden="true" />
              ) : (
                <Download aria-hidden="true" />
              )}
              {pwa.phase === "opening"
                ? t("pwaOpening")
                : pwa.phase === "error"
                  ? t("pwaShowInstructions")
                  : pwa.ios
                    ? t("pwaShowHow")
                    : pwa.available
                      ? t("pwaInstall")
                      : t("pwaHow")}
            </Button>
            <p className="pwa-caption">
              {pwa.workerError ? t("pwaWorkerUnavailable") : t("pwaOptional")}
            </p>
          </CardContent>
        </Card>
      )}
      {pwa.update && !dismissed && (
        <Alert className="pwa-update">
          <RefreshCw aria-hidden="true" />
          <AlertDescription>
            <h2>{t("pwaUpdate")}</h2>
            <p>{t("pwaUpdateDetail")}</p>
            <Button variant="outline" onClick={() => setDismissed(true)}>
              {t("pwaDismiss")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <Dialog
        open={guide === "dialog"}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent
          className="pwa-guide"
          showCloseButton={false}
          onCloseAutoFocus={returnFocus}
        >
          <Button
            variant="ghost"
            className="pwa-close"
            aria-label={t("uiClose")}
            onClick={close}
          >
            <X aria-hidden="true" />
          </Button>
          <DialogHeader>
            <Mark />
            <DialogTitle className="pwa-guide-title">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Steps ios={pwa.ios} />
          <Button className="pwa-action" onClick={close}>
            {t("pwaGotIt")}
          </Button>
        </DialogContent>
      </Dialog>
      <Drawer
        autoFocus
        open={guide === "drawer"}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DrawerContent
          className="pwa-guide pwa-drawer"
          onCloseAutoFocus={returnFocus}
        >
          <Button
            variant="ghost"
            className="pwa-close"
            aria-label={t("uiClose")}
            onClick={close}
          >
            <X aria-hidden="true" />
          </Button>
          <DrawerHeader>
            <Mark />
            <DrawerTitle className="pwa-guide-title">{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <Steps ios={pwa.ios} />
          <Button className="pwa-action" onClick={close}>
            {t("pwaGotIt")}
          </Button>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
