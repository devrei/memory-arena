// Every language's strings, in one place for useT() and for page titles.
import en from "./en.json";
import es from "./es.json";
import ko from "./ko.json";
import type { Locale } from "./locales";

// Typed as English's shape: a language missing a key English has is a type
// error here, before any test runs.
export const MESSAGES: Record<Locale, typeof en> = { en, ko, es };
