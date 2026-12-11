// Language-neutral application boundary; version one ships English only.
export { EN_LANGUAGE, EN_LOCALE, t } from "./en";
export type TranslationKey = keyof typeof import("./en").en;
