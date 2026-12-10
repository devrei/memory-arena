import { data, Link } from "react-router";

import { MistakeTypes } from "~/components/MistakeTypes";
import { ScaleTable } from "~/components/ScaleTable";
import { ShareButton } from "~/components/ShareButton";
import { HTML_LANG, isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import { metaText, pageMeta, publicUrl } from "~/lib/meta";
import { replaySummaries } from "~/lib/replays.server";
import page from "~/styles/page.module.css";

import type { Route } from "./+types/home";
import styles from "./home.module.css";

// Build time only (prerender): the static site reads no files later.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  return { games: replaySummaries() };
}

export function meta({ params }: Route.MetaArgs) {
  return [
    ...pageMeta({
      lang: params.lang,
      path: "",
      title: metaText(params.lang, "titles.home"),
      description: metaText(params.lang, "descriptions.home"),
    }),
    // Structured data: tells search engines the site's name and language.
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: metaText(params.lang, "meta.title"),
        url: publicUrl(params.lang ?? ""),
        description: metaText(params.lang, "descriptions.home"),
        inLanguage: HTML_LANG[isLocale(params.lang) ? params.lang : "en"],
      },
    },
  ];
}

export default function Home({ loaderData, params }: Route.ComponentProps) {
  const t = useT();
  const { games } = loaderData;
  return (
    <main className={page.page}>
      <section className={styles.hero}>
        <p className={styles.kicker}>{t("landing.kicker")}</p>
        <h1 className={styles.heading}>{t("landing.heading")}</h1>
        <p className={styles.lead}>{t("landing.lead")}</p>
        <div className={styles.actions}>
          <Link to={`/${params.lang}/games`} className={styles.primary}>
            {t("landing.watch")}
          </Link>
          <Link to={`/${params.lang}/how`} className={styles.secondary}>
            {t("landing.learn")}
          </Link>
          <ShareButton title={t("meta.title")} />
        </div>
      </section>

      <section className={page.section} aria-labelledby="scale-title">
        <h2 id="scale-title" className={page.sectionTitle}>
          {t("landing.scaleTitle")}
        </h2>
        <p className={page.lead}>{t("landing.scaleLead")}</p>
        <ScaleTable games={games} />
      </section>

      <section className={page.section} aria-labelledby="mistakes-title">
        <h2 id="mistakes-title" className={page.sectionTitle}>
          {t("landing.mistakesTitle")}
        </h2>
        <p className={page.lead}>{t("landing.mistakesLead")}</p>
        <MistakeTypes />
        <p>
          <Link to={`/${params.lang}/how`} className={page.textLink}>
            {t("landing.howLink")}
          </Link>
        </p>
      </section>
    </main>
  );
}
