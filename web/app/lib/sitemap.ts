// The sitemap: every page in every language, each listing its versions in
// the other languages, so search engines show the right one. Plain
// functions, so they can be tested without a build.

export type SitemapInput = {
  siteUrl: string; // e.g. https://devrei.github.io/memory-arena
  locales: readonly string[]; // as in addresses: en, ko, es
  htmlLang: Record<string, string>; // en → en, es → es-MX
  pages: string[]; // the part after the language: "", "games", "replays/<id>"
};

const xmlEscape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The page's address, ending in a slash as GitHub Pages serves it. */
export const pageUrl = (siteUrl: string, locale: string, page: string) =>
  `${siteUrl}/${locale}/${page ? `${page}/` : ""}`;

export function buildSitemap({ siteUrl, locales, htmlLang, pages }: SitemapInput): string {
  const entries = pages.flatMap((page) =>
    locales.map((locale) => {
      const alternates = locales
        .map((l) => `    <xhtml:link rel="alternate" hreflang="${htmlLang[l]}" href="${xmlEscape(pageUrl(siteUrl, l, page))}"/>`)
        .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(pageUrl(siteUrl, locales[0], page))}"/>`)
        .join("\n");
      return `  <url>\n    <loc>${xmlEscape(pageUrl(siteUrl, locale, page))}</loc>\n${alternates}\n  </url>`;
    }),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>
`;
}
