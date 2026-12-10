import { useParams } from "react-router";

import en from "./en.json";
import ko from "./ko.json";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";
import { translate, type Messages } from "./t";

const MESSAGES: Record<Locale, Messages> = { en, ko };

/** The page's language, from the :lang part of the address. */
export function useLocale(): Locale {
  const { lang } = useParams();
  return isLocale(lang) ? lang : DEFAULT_LOCALE;
}

/** t("home.title"), t("home.imagesLead", { count: 50 }) in the page's language. */
export function useT() {
  const locale = useLocale();
  return (key: string, vars?: Record<string, string | number>) => translate(MESSAGES[locale], key, vars);
}
