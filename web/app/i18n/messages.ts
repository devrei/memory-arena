// Every language's strings, in one place for useT() and for page titles.
import en from "./en.json";
import es from "./es.json";
import ko from "./ko.json";
import type { Locale } from "./locales";
import type { Messages } from "./t";

export const MESSAGES: Record<Locale, Messages> = { en, ko, es };
