// The site's languages, as they appear in addresses (/en, /ko, /es).
// English is the default.
export const LOCALES = ["en", "ko", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Each language named in itself, for the language switch. */
export const LANGUAGES: Record<Locale, string> = { en: "English", ko: "한국어", es: "Español" };

/** Shorter names for narrow screens. */
export const LANGUAGES_SHORT: Record<Locale, string> = { en: "EN", ko: "한국어", es: "ES" };

/**
 * The language tag for <html lang> and lang="" attributes. The Spanish is
 * written for Mexico (memorama, tú), so it says so: browsers and screen
 * readers then pick the right voice and spelling rules.
 */
export const HTML_LANG: Record<Locale, string> = { en: "en", ko: "ko", es: "es-MX" };

export const isLocale = (s: string | undefined): s is Locale => LOCALES.includes(s as Locale);
