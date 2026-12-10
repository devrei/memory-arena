// /sitemap.xml, written to a file at build time like every other page.
import { HTML_LANG, LOCALES } from "~/i18n/locales";
import { SITE_URL } from "~/lib/meta";
import { replayIds } from "~/lib/replays.server";
import { buildSitemap } from "~/lib/sitemap";

export function loader() {
  const pages = ["", "games", "cards", "how", ...replayIds().map((id) => `replays/${id}`)];
  const xml = buildSitemap({ siteUrl: SITE_URL, locales: LOCALES, htmlLang: HTML_LANG, pages });
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
