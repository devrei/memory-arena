// Page titles and the tags link previews read (Open Graph, Twitter cards),
// in the page's language. meta() functions cannot use hooks, so this reads
// the strings directly.
import { DEFAULT_LOCALE, HTML_LANG, isLocale, LOCALES, type Locale } from "~/i18n/locales";
import { MESSAGES } from "~/i18n/messages";
import { translate } from "~/i18n/t";

/** Where the site is published (GitHub Pages). Previews need full URLs. */
export const SITE_URL = "https://devrei.github.io/memory-arena";

// Open Graph writes locales with an underscore and a country.
const OG_LOCALE: Record<Locale, string> = { en: "en_US", ko: "ko_KR", es: "es_MX" };

const localeOf = (lang: string | undefined): Locale => (isLocale(lang) ? lang : DEFAULT_LOCALE);

/**
 * A page's public address. Every page is a folder with an index.html, and
 * GitHub Pages redirects /en to /en/, so the address with the slash is the
 * one search engines and shared links should use.
 */
export function publicUrl(pathname: string): string {
  const clean = pathname.replace(/^\/+|\/+$/g, "");
  return `${SITE_URL}/${clean ? `${clean}/` : ""}`;
}

/** pageTitle("es", "titles.games") → "Partidas · Memory Arena" */
export function pageTitle(lang: string | undefined, key?: string, vars?: Record<string, string | number>) {
  const messages = MESSAGES[localeOf(lang)];
  const site = translate(messages, "meta.title");
  return key ? `${translate(messages, key, vars)} · ${site}` : site;
}

/** A string in the page's language, for meta() functions. */
export function metaText(lang: string | undefined, key: string, vars?: Record<string, string | number>) {
  return translate(MESSAGES[localeOf(lang)], key, vars);
}

/**
 * Everything a page's <head> needs to be shared: title, description, the
 * preview card, the canonical address and the same page in the other
 * languages. `path` is the part after the language, "" for the landing page.
 */
export function pageMeta({ lang, path, title, description }: { lang: string | undefined; path: string; title: string; description: string }) {
  const locale = localeOf(lang);
  const site = translate(MESSAGES[locale], "meta.title");
  const url = (l: Locale) => publicUrl(`${l}/${path}`);
  const image = `${SITE_URL}/og/${locale}.png`;
  const imageAlt = `${site}: ${translate(MESSAGES[locale], "landing.heading")}`;
  return [
    { title },
    { name: "description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: site },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url(locale) },
    { property: "og:image", content: image },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: imageAlt },
    { property: "og:locale", content: OG_LOCALE[locale] },
    ...LOCALES.filter((l) => l !== locale).map((l) => ({ property: "og:locale:alternate", content: OG_LOCALE[l] })),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: imageAlt },
    { tagName: "link", rel: "canonical", href: url(locale) },
    ...LOCALES.map((l) => ({ tagName: "link", rel: "alternate", hrefLang: HTML_LANG[l], href: url(l) })),
    { tagName: "link", rel: "alternate", hrefLang: "x-default", href: url(DEFAULT_LOCALE) },
  ];
}
