import { useParams } from "react-router";

import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";
import { MESSAGES } from "./messages";
import { type MessageKey, translate, type Vars } from "./t";

/** The page's language, from the :lang part of the address. */
export function useLocale(): Locale {
  const { lang } = useParams();
  return isLocale(lang) ? lang : DEFAULT_LOCALE;
}

/** t("meta.title"), t("home.imagesLead", { count: 50 }) in the page's language. */
export function useT() {
  const locale = useLocale();
  return (key: MessageKey, vars?: Vars) => translate(MESSAGES[locale], key, vars);
}
