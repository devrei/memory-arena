// A small translation helper: nested JSON per language, keys like
// "home.title", and {name} placeholders. Plain functions, so it is easy to
// test and to read in a debugger; useT() in ./useT.ts wraps it for React.

import type { Locale } from "./locales.ts";

export type Messages = { [key: string]: string | Messages };

/** "home.title" → the string at that path, or the key itself if missing (easy to spot). */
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
