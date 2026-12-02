import { type TranslateOptions, I18n } from "i18n-js";
import { translations } from "./locales";

export const i18n = new I18n(translations);

i18n.defaultLocale = "en";
i18n.enableFallback = true;

export const t = <T = string>(key: string, options?: TranslateOptions): T =>
  i18n.t(key, options) as T;
