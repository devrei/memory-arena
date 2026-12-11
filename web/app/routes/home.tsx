import { data, Link } from "react-router";

import { MistakeTypes } from "~/components/MistakeTypes";
import { ReplayBoard, type CardImage } from "~/components/ReplayBoard";
import { ScaleTable } from "~/components/ScaleTable";
import { ShareButton } from "~/components/ShareButton";
import { HTML_LANG, isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import { HERO_MOMENT } from "~/lib/hero";
import type { ImageId } from "~/lib/images";
import { readAnswerKey } from "~/lib/key.server";
import { metaText, pageMeta, publicUrl } from "~/lib/meta";
import { boardAt, flipAt, playerName, sameCaption } from "~/lib/replay";
import { readReplay, replaySummaries } from "~/lib/replays.server";
import page from "~/styles/page.module.css";

import type { Route } from "./+types/home";
import styles from "./home.module.css";

// Build time only (prerender): the static site reads no files later.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  return { games: replaySummaries(), moment: heroMoment() };
}

// The recorded flip for the hero, with only what the picture needs: the
// board at that step and the two face-up cards. The build fails if the
// replay no longer shows two different pictures with one caption there.
function heroMoment() {
  const r = readReplay(HERO_MOMENT.replay);
  const flip = r && flipAt(r, HERO_MOMENT.step);
  if (
    !r ||
    !r.vision ||
    !flip?.second ||
    flip.turn.match ||
    !sameCaption(r, flip.turn.first, flip.turn.second)
  ) {
    throw new Error(
      `hero moment ${HERO_MOMENT.replay} step ${HERO_MOMENT.step} is not a same-caption miss`,
    );
  }
  const ids = [r.layout[flip.turn.first - 1], r.layout[flip.turn.second - 1]];
  const images: Record<ImageId, CardImage> = {};
  for (const im of readAnswerKey().images) {
    if (ids.includes(im.id))
      images[im.id] = {
        label: im.label.replaceAll("-", " "),
        description: im.description,
      };
  }
  return {
    id: HERO_MOMENT.replay,
    player: r.player,
    size: r.size,
    layout: r.layout,
    board: boardAt(r, HERO_MOMENT.step),
    images,
    turn: Math.ceil(HERO_MOMENT.step / 2),
    caption: r.vision.captions[ids[0]]
      .replace(/^In this image we can see /, "")
      .replace(/\.$/, ""),
    labels: ids.map((id) => images[id].label),
  };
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
  const { games, moment } = loaderData;
  return (
    <main className={page.page}>
      <section className={styles.hero}>
        <div className={styles.text}>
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
        </div>

        {/* A real moment from a recorded game, not a mock-up. */}
        <figure className={styles.moment}>
          <ReplayBoard
            size={moment.size}
            layout={moment.layout}
            board={moment.board}
            images={moment.images}
          />
          <figcaption className={styles.momentCaption}>
            <span className={styles.momentWho}>
              {t("landing.momentWho", {
                player: playerName(moment.player, t),
                turn: moment.turn,
              })}
            </span>
            <span>
              {t("landing.moment", {
                caption: moment.caption,
                a: moment.labels[0],
                b: moment.labels[1],
              })}
            </span>
            <Link
              to={`/${params.lang}/replays/${moment.id}`}
              className={page.textLink}
            >
              {t("landing.momentLink")}
            </Link>
          </figcaption>
        </figure>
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
