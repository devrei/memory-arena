// A small translation helper: nested JSON per language, keys like
// "meta.title", and {name} placeholders. Plain functions, so it is easy to
// test and to read in a debugger; useT() in ./useT.ts wraps it for React.

import type en from "./en.json";
import type { Locale } from "./locales.ts";

export type Messages = { [key: string]: string | Messages };

/**
 * Every key that leads to a string, as a dotted path: "meta.title",
 * "mistakes.count.vision", ... English is the reference, so a key missing
 * from en.json is a type error, and so is a key built from pieces, like
 * `mistakes.count.${type}`, unless every piece it can take leads somewhere.
 */
type Leaves<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];
export type MessageKey = Leaves<typeof en>;

/** Values for {placeholders}. */
export type Vars = Record<string, string | number>;

/** "meta.title" → the string at that path, or the key itself if missing (easy to spot). */
export function lookup(messages: Messages, key: string): string {
  let node: string | Messages | undefined = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object") return key;
    node = node[part];
  }
  return typeof node === "string" ? node : key;
}

/** Fills {name} placeholders. A placeholder with no value is left as is. */
export function format(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

export function translate(messages: Messages, key: string, vars?: Record<string, string | number>): string {
  return format(lookup(messages, key), vars);
}

export type { Locale };
