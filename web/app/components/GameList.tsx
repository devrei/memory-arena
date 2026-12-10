import { Link } from "react-router";

import { useLocale, useT } from "~/i18n/useT";
import type { ReplaySummary } from "~/lib/replay";

import styles from "./GameList.module.css";

/** One link per recorded game, smallest board first. */
export function GameList({ games }: { games: ReplaySummary[] }) {
  const t = useT();
  const locale = useLocale();
  return (
    <ul className={styles.list}>
      {games.map((g) => {
        const player = t(`players.${g.player}`);
        return (
          <li key={g.id}>
            <Link to={`/${locale}/replays/${g.id}`} className={styles.game}>
              <span className={styles.cards}>{t("games.cards", { cards: g.cards })}</span>
              <span className={styles.player}>{player}</span>
              <span className={styles.turns}>{t("games.turns", { turns: g.turns })}</span>
              <span className={styles.recorded}>{t("games.recorded", { date: g.recordedAt })}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
