"use client";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  PLATFORM_IDS,
  platformPresets,
  type PlatformId,
} from "@clipverti/shared/presets/platforms";
import {
  advancedDraft,
  selectionFromDraft,
  selectionLengthBounds,
  REQUESTED_CLIPS,
  type ProjectSelection,
  type AdvancedDraft,
} from "@clipverti/shared/presets/selection";
import { t, EN_LOCALE, type TranslationKey } from "../../lib/i18n";
import { CheckboxCard } from "../shared/CheckboxCard";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Checkbox } from "../ui/checkbox";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import {
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
} from "../ui/drawer";
const marks = {
  tiktok: "platformTikTokMark",
  "instagram-reels": "platformInstagramMark",
  facebook: "platformFacebookMark",
  "youtube-shorts": "platformYouTubeMark",
  x: "platformXMark",
  linkedin: "platformLinkedInMark",
} as const satisfies Record<PlatformId, TranslationKey>;
const mediaQuery = "(max-width: 63.999rem)";
function subscribe(listener: () => void) {
  const media = window.matchMedia(mediaQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
const compact = () => window.matchMedia(mediaQuery).matches;
export function PlatformPicker({
  value,
  disabled = false,
  saving = false,
  onChange,
}: {
  value: ProjectSelection;
  disabled?: boolean;
  saving?: boolean;
  onChange: (next: ProjectSelection) => Promise<boolean>;
}) {
  const mobile = useSyncExternalStore(subscribe, compact, () => false),
    [open, setOpen] = useState(false),
    [draft, setDraft] = useState<AdvancedDraft>(() => advancedDraft(value));
  const customRef = useRef<HTMLButtonElement>(null),
    prefix = useId(),
    format = new Intl.NumberFormat(EN_LOCALE),
    bounds = selectionLengthBounds(value.platforms),
    validation = selectionFromDraft(value.platforms, draft);
  const openChange = (next: boolean) => {
    if (next && !open) setDraft(advancedDraft(value));
    setOpen(next);
  };
  const change = (id: PlatformId, checked: boolean) => {
    const parsed = selectionFromDraft(
      checked
        ? [...value.platforms, id]
        : value.platforms.filter((v) => v !== id),
      advancedDraft(value),
    );
    if (parsed.success) void onChange(parsed.data);
  };
  const edit = (field: "minimum" | "maximum" | "count", text: string) =>
    setDraft((current) => ({ ...current, [field]: text }));
  const submit = async () => {
    if (!disabled && validation.success) {
      await onChange(validation.data);
      setOpen(false);
    }
  };
  const fields = (
    <div className="platform-advanced-fields">
      <Label className="platform-custom-label" htmlFor={`${prefix}-custom`}>
        <Checkbox
          ref={customRef}
          id={`${prefix}-custom`}
          checked={draft.custom}
          disabled={disabled}
          onCheckedChange={(v) =>
            setDraft((current) => ({ ...current, custom: v === true }))
          }
        />
        {t("platformCustom")}
      </Label>
      <p>{t("platformAutomaticHint")}</p>
      <div className="platform-range-fields">
        <div className="platform-range-field">
          <Label htmlFor={`${prefix}-minimum`}>{t("platformMinimum")}</Label>
          <Input
            id={`${prefix}-minimum`}
            type="number"
            inputMode="numeric"
            min={bounds.minSeconds}
            max={bounds.maxSeconds}
            step={1}
            disabled={disabled || !draft.custom}
            value={draft.minimum}
            aria-describedby={`${prefix}-range ${prefix}-error`}
            aria-invalid={draft.custom && !validation.success}
            onChange={(e) => edit("minimum", e.target.value)}
          />
        </div>
        <div className="platform-range-field">
          <Label htmlFor={`${prefix}-maximum`}>{t("platformMaximum")}</Label>
          <Input
            id={`${prefix}-maximum`}
            type="number"
            inputMode="numeric"
            min={bounds.minSeconds}
            max={bounds.maxSeconds}
            step={1}
            disabled={disabled || !draft.custom}
            value={draft.maximum}
            aria-describedby={`${prefix}-range ${prefix}-error`}
            aria-invalid={draft.custom && !validation.success}
            onChange={(e) => edit("maximum", e.target.value)}
          />
        </div>
      </div>
      <p id={`${prefix}-range`}>
        {t("platformRangeHint")(
          format.format(bounds.minSeconds),
          format.format(bounds.maxSeconds),
        )}
      </p>
      <Label htmlFor={`${prefix}-count`}>{t("platformRequestedCount")}</Label>
      <Input
        id={`${prefix}-count`}
        type="number"
        inputMode="numeric"
        min={REQUESTED_CLIPS.min}
        max={REQUESTED_CLIPS.max}
        step={1}
        disabled={disabled || !draft.custom}
        value={draft.count}
        aria-describedby={`${prefix}-count-hint ${prefix}-error`}
        aria-invalid={draft.custom && !validation.success}
        onChange={(e) => edit("count", e.target.value)}
      />
      <p id={`${prefix}-count-hint`}>
        {t("platformCountLimits")(
          format.format(REQUESTED_CLIPS.min),
          format.format(REQUESTED_CLIPS.max),
        )}{" "}
        {t("platformCountHint")}
      </p>
      <p
        id={`${prefix}-error`}
        role={draft.custom && !validation.success ? "alert" : undefined}
      >
        {draft.custom && !validation.success
          ? t("platformAdvancedInvalid")
          : ""}
      </p>
    </div>
  );
  const trigger = (
      <Button
        className="platform-advanced-trigger"
        variant="outline"
        disabled={disabled}
      >
        <SlidersHorizontal aria-hidden="true" />
        {t("platformAdvanced")}
      </Button>
    ),
    done = (
      <Button
        disabled={disabled || !validation.success}
        onClick={() => void submit()}
      >
        {saving ? t("platformChoicesSaving") : t("platformDone")}
      </Button>
    );
  const focusCustom = (event: Event) => {
    event.preventDefault();
    customRef.current?.focus();
  };
  return (
    <section className="platform-picker">
      <fieldset disabled={disabled}>
        <legend>{t("platformPickerLegend")}</legend>
        <p>{t("platformPickerHint")}</p>
        <div className="platform-card-grid">
          {PLATFORM_IDS.map((id) => {
            const p = platformPresets[id];
            return (
              <CheckboxCard
                key={id}
                label={t(p.labelKey)}
                description={t("platformRecommendation")(
                  format.format(p.targetClipLengthMs.min / 1000),
                  format.format(p.targetClipLengthMs.max / 1000),
                  `${p.aspectRatio.width}:${p.aspectRatio.height}`,
                )}
                icon={t(marks[id])}
                checked={value.platforms.includes(id)}
                disabled={disabled}
                onCheckedChange={(checked) => change(id, checked)}
              />
            );
          })}
        </div>
      </fieldset>
      <p className="platform-selection-summary" role="status">
        {value.advanced.mode === "automatic"
          ? t("platformAutomaticSummary")
          : t("platformCustomSummary")}
      </p>
      {mobile ? (
        <Drawer open={open} onOpenChange={openChange}>
          <DrawerTrigger asChild>{trigger}</DrawerTrigger>
          <DrawerContent
            className="platform-advanced"
            onOpenAutoFocus={focusCustom}
          >
            <DrawerHeader>
              <DrawerTitle>{t("platformAdvanced")}</DrawerTitle>
              <DrawerDescription>{t("platformAdvancedHint")}</DrawerDescription>
            </DrawerHeader>
            {fields}
            <DrawerFooter>{done}</DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={open} onOpenChange={openChange}>
          <DialogTrigger asChild>{trigger}</DialogTrigger>
          <DialogContent
            className="platform-advanced"
            onOpenAutoFocus={focusCustom}
          >
            <DialogHeader>
              <DialogTitle>{t("platformAdvanced")}</DialogTitle>
              <DialogDescription>{t("platformAdvancedHint")}</DialogDescription>
            </DialogHeader>
            {fields}
            <DialogFooter>{done}</DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <p>
        {saving
          ? t("platformChoicesSaving")
          : disabled
            ? t("platformReloadChoices")
            : value.platforms.length === 0
              ? t("platformChooseOne")
              : t("platformChoicesSaved")}
      </p>
    </section>
  );
}
