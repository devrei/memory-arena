import { readFileSync } from "node:fs";
import path from "node:path";

import { data, Link } from "react-router";

import type { CardImage } from "~/components/ReplayBoard";
import { ReplayViewer } from "~/components/ReplayViewer";
import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import type { AnswerKey } from "~/lib/images";
import { readReplay } from "~/lib/replays.server";

import type { Route } from "./+types/replay";
import styles from "./replay.module.css";

// Build time only: one page per replay and language. The answer key's
// labels are for the people watching; no model ever sees this page's data.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  const replay = readReplay(params.id);
  if (!replay) throw data(null, { status: 404 });

  const file = path.join(process.cwd(), "..", "assets", "images", "images.json");
  const key = JSON.parse(readFileSync(file, "utf8")) as AnswerKey;
  const onBoard = new Set(replay.layout);
  const images: Record<string, CardImage> = {};
  for (const im of key.images) {
    if (onBoard.has(im.id)) images[im.id] = { label: im.label.replaceAll("-", " "), description: im.description };
  }
  return { replay, images };
}

export function meta({ params }: Route.MetaArgs) {
  const ko = params.lang === "ko";
  return [{ title: `${ko ? "다시 보기" : "Replay"} · ${ko ? "메모리 아레나" : "Memory Arena"}` }];
}

export default function ReplayPage({ loaderData, params }: Route.ComponentProps) {
  const t = useT();
  const { replay, images } = loaderData;
  const player = t(`players.${replay.player.name}`);
  return (
    <main className={styles.page}>
      <Link to={`/${params.lang}`} className={styles.back}>
        {t("replay.allGames")}
      </Link>
      <h1 className={styles.title}>{t("replay.title", { player, cards: replay.size.cards })}</h1>
      <p className={styles.label}>{t("replay.recorded", { player, date: replay.recordedAt })}</p>
      <ReplayViewer replay={replay} images={images} />
    </main>
  );
}
