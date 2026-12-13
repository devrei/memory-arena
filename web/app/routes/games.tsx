import { data } from "react-router";

import { GameList } from "~/components/GameList";
import { LocalReplay } from "~/components/LocalReplay";
import type { CardImage } from "~/components/ReplayBoard";
import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import { readAnswerKey } from "~/lib/key.server";
import { metaText, pageMeta, pageTitle } from "~/lib/meta";
import { replaySummaries } from "~/lib/replays.server";
import page from "~/styles/page.module.css";

import type { Route } from "./+types/games";

export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  const images: Record<ImageId, CardImage> = {};
  for (const image of readAnswerKey().images) {
    images[image.id] = { label: image.label.replaceAll("-", " "), description: image.description };
  }
  return { games: replaySummaries(), images };
}

export function meta({ params }: Route.MetaArgs) {
  return pageMeta({
    lang: params.lang,
    path: "games",
    title: pageTitle(params.lang, "titles.games"),
    description: metaText(params.lang, "descriptions.games"),
  });
}

export default function Games({ loaderData }: Route.ComponentProps) {
  const t = useT();
  return (
    <main className={page.page}>
      <section className={page.section}>
        <h1 className={page.title}>{t("games.title")}</h1>
        <p className={page.lead}>{t("games.lead")}</p>
        <GameList games={loaderData.games} />
      </section>
      <LocalReplay images={loaderData.images} />
    </main>
  );
}
