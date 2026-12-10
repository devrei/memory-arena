// Page titles: "<page> · Memory Arena" in the page's language. meta()
// functions cannot use hooks, so this reads the strings directly.
import { DEFAULT_LOCALE, isLocale } from "~/i18n/locales";
import { MESSAGES } from "~/i18n/messages";
import { translate } from "~/i18n/t";

/** pageTitle("es", "titles.games") → "Partidas · Memory Arena" */
export function pageTitle(lang: string | undefined, key?: string) {
  const messages = MESSAGES[isLocale(lang) ? lang : DEFAULT_LOCALE];
  const site = translate(messages, "meta.title");
  return key ? `${translate(messages, key)} · ${site}` : site;
}
