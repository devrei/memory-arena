import { data, Link } from "react-router";

import type { CardImage } from "~/components/ReplayBoard";
import { MistakeCounts } from "~/components/MistakeCounts";
import { ReplayViewer } from "~/components/ReplayViewer";
import { ShareButton } from "~/components/ShareButton";
import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import { readAnswerKey } from "~/lib/key.server";
import { metaText, pageMeta, pageTitle } from "~/lib/meta";
import { mistakeCounts } from "~/lib/mistakes";
import { playerName } from "~/lib/replay";
import { readReplay, readReplayAnalytics } from "~/lib/replays.server";

import type { Route } from "./+types/replay";
import styles from "./replay.module.css";

// Build time only: one page per replay and language. The answer key's
// labels are for the people watching; no model ever sees this page's data.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  const replay = readReplay(params.id);
  if (!replay) throw data(null, { status: 404 });

  const key = readAnswerKey();
  const onBoard = new Set(replay.layout);
  const images: Record<ImageId, CardImage> = {};
  for (const im of key.images) {
    if (onBoard.has(im.id)) images[im.id] = { label: im.label.replaceAll("-", " "), description: im.description };
  }
  return { replay, images, analytics: readReplayAnalytics(params.id) };
}

// The game's own title, e.g. "Perfect-memory bot · 30 cards · Memory Arena".
export function meta({ params, loaderData }: Route.MetaArgs) {
  const r = loaderData?.replay;
  if (!r) return [{ title: pageTitle(params.lang, "titles.replay") }];
  const player = playerName(r.player, (key) => metaText(params.lang, key));
  return pageMeta({
    lang: params.lang,
    path: `replays/${params.id}`,
    title: pageTitle(params.lang, "replay.title", { player, cards: r.size.cards }),
    description: metaText(params.lang, "descriptions.replay", { player, cards: r.size.cards, turns: r.turns.length }),
  });
}

export default function ReplayPage({ loaderData, params }: Route.ComponentProps) {
  const t = useT();
  const { replay, images, analytics } = loaderData;
  const player = playerName(replay.player, t);
  return (
    <main className={styles.page}>
      <Link to={`/${params.lang}/games`} className={styles.back}>
        {t("replay.allGames")}
      </Link>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{t("replay.title", { player, cards: replay.size.cards })}</h1>
        <ShareButton title={t("replay.title", { player, cards: replay.size.cards })} />
      </div>
      <p className={styles.label}>{t("replay.recorded", { player, date: replay.recordedAt })}</p>
      {replay.player.kind === "agent" && <p className={styles.note}>{t(`replay.via.${replay.player.via}`)}</p>}
      {replay.vision && (
        <p className={styles.note}>
          {t("replay.visionNote", { models: replay.vision.models, date: replay.vision.recordedAt })}
        </p>
      )}
      <p className={styles.mistakes}>
        <MistakeCounts counts={mistakeCounts(replay)} />
        <Link to={`/${params.lang}/how#mistakes-title`} className={styles.how}>
          {t("mistakes.howLink")}
        </Link>
      </p>
      <ReplayViewer replay={replay} images={images} analytics={analytics} />
    </main>
  );
}
