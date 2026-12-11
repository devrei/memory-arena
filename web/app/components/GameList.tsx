import { Link } from "react-router";

import { useLocale, useT } from "~/i18n/useT";
import { playerName, type ReplaySummary } from "~/lib/replay";

import { MistakeCounts } from "./MistakeCounts";
import styles from "./GameList.module.css";

/**
 * Recorded games grouped by board: every game in a group was dealt the same
 * cards in the same places, so a visitor can pick players to compare. In a
 * group, fewest turns first.
 */
export function GameList({ games }: { games: ReplaySummary[] }) {
  const t = useT();
  const locale = useLocale();
  const groups = new Map<string, ReplaySummary[]>();
  for (const g of games) {
    const key = `${g.cards}-${g.seed}`;
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  return (
    <div className={styles.groups}>
      {[...groups.values()].map((group) => {
        const { cards, seed } = group[0];
        const most = Math.max(...group.map((g) => g.turns));
        return (
          <section key={`${cards}-${seed}`} className={styles.group}>
            <h2 className={styles.board}>{t("games.board", { cards, seed })}</h2>
            <ul className={styles.list}>
              {group.map((g) => (
                <li key={g.id}>
                  <Link to={`/${locale}/replays/${g.id}`} className={styles.game}>
                    <span className={styles.player}>{playerName(g.player, t)}</span>
                    <span className={styles.kind} data-kind={g.player.kind}>
                      {t(`games.kind.${g.player.kind === "bot" ? "bot" : (g.player.via ?? "ollama")}`)}
                    </span>
                    <span className={styles.turns}>{t("games.turns", { turns: g.turns })}</span>
                    {/* Turns against the slowest game in the group, so the gap shows at a glance. */}
                    <span className={styles.bar} aria-hidden="true">
                      <span style={{ inlineSize: `${(g.turns / most) * 100}%` }} />
                    </span>
                    <span className={styles.mistakes}>
                      <MistakeCounts counts={g.mistakes} />
                    </span>
                    <span className={styles.recorded}>{t("games.recorded", { date: g.recordedAt })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
