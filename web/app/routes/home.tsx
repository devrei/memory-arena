import { data, Link } from "react-router";

import { MistakeTypes } from "~/components/MistakeTypes";
import { ReplayViewer } from "~/components/ReplayViewer";
import { ScaleTable } from "~/components/ScaleTable";
import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import { readAnswerKey } from "~/lib/key.server";
import { pageTitle } from "~/lib/meta";
import { readReplay, replaySummaries } from "~/lib/replays.server";
import page from "~/styles/page.module.css";

import type { Route } from "./+types/home";
import styles from "./home.module.css";

// The game the landing page shows: the smallest board, played without a
// wasted flip, so a first-time visitor can follow every card.
const FEATURED = "perfect-memory-30-seed1";

// Build time only (prerender): the static site reads no files later.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  const replay = readReplay(FEATURED);
  if (!replay) throw new Error(`featured replay ${FEATURED} is missing`);
  const onBoard = new Set(replay.layout);
  const images = Object.fromEntries(
    readAnswerKey()
      .images.filter((im) => onBoard.has(im.id))
      .map((im) => [im.id, { label: im.label.replaceAll("-", " "), description: im.description }]),
  );
  return { replay, images, games: replaySummaries() };
}

export function meta({ params }: Route.MetaArgs) {
  return [{ title: pageTitle(params.lang) }];
}

export default function Home({ loaderData, params }: Route.ComponentProps) {
  const t = useT();
  const { replay, images, games } = loaderData;
  const player = t(`players.${replay.player.name}`);
  return (
    <main className={page.page}>
      <section className={styles.hero}>
        <p className={styles.kicker}>{t("landing.kicker")}</p>
        <h1 className={styles.heading}>{t("landing.heading")}</h1>
        <p className={styles.lead}>{t("landing.lead")}</p>
        <div className={styles.actions}>
          <a href="#demo" className={styles.primary}>
            {t("landing.watch")}
          </a>
          <Link to={`/${params.lang}/how`} className={styles.secondary}>
            {t("landing.learn")}
          </Link>
        </div>
      </section>

      <section id="demo" className={page.section} aria-labelledby="demo-title">
        <h2 id="demo-title" className={page.sectionTitle}>
          {t("landing.demoTitle")}
        </h2>
        <p className={page.lead}>{t("landing.demoLead")}</p>
        <p className={styles.recorded}>{t("replay.recorded", { player, date: replay.recordedAt })}</p>
        <ReplayViewer replay={replay} images={images} />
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
