import type { Config } from "@react-router/dev/config";

import { LOCALES } from "./app/i18n/locales";
import { replayIds } from "./app/lib/replays.server";

// The site is plain static files for GitHub Pages: no server, no hosting
// bill. ssr: false with prerender writes each page to HTML at build time;
// loaders run then, not in the browser. On GitHub Pages the site lives
// under /<repo-name>/, set through BASE_PATH (e.g. BASE_PATH=/memory-arena).
// Every replay gets its own page in every language.
export default {
  ssr: false,
  prerender: [
    "/",
    "/sitemap.xml",
    ...LOCALES.flatMap((l) => [
      `/${l}`,
      ...["games", "cards", "how"].map((p) => `/${l}/${p}`),
      ...replayIds().map((id) => `/${l}/replays/${id}`),
    ]),
  ],
  basename: `${process.env.BASE_PATH ?? ""}/`,
} satisfies Config;
