// The site's languages. English is the default.
export const LOCALES = ["en", "ko"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Each language named in itself, for the language picker. */
export const LANGUAGES: Record<Locale, string> = { en: "English", ko: "한국어" };

/** Shorter names for narrow screens. */
export const LANGUAGES_SHORT: Record<Locale, string> = { en: "EN", ko: "한국어" };

export const isLocale = (s: string | undefined): s is Locale => LOCALES.includes(s as Locale);
