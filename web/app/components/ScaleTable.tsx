import { Link } from "react-router";

import { useLocale, useT } from "~/i18n/useT";
import type { ReplaySummary } from "~/lib/replay";

import styles from "./ScaleTable.module.css";

const PLAYERS = ["perfect-memory", "random"] as const;

/**
 * Turns taken by each bot on each board, from the recorded games on deal 1
 * (the one deal recorded at every size): the two ends of the scale every AI
 * agent is measured on. Each number links to the game it came from.
 */
export function ScaleTable({ games }: { games: ReplaySummary[] }) {
  const t = useT();
  const locale = useLocale();
  const bots = games.filter((g) => g.player.kind === "bot" && g.seed === 1);
  const boards = [...new Set(bots.map((g) => g.cards))].sort((a, b) => a - b);
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">{t("scale.board")}</th>
          {PLAYERS.map((p) => (
            <th key={p} scope="col">
              {t(`players.${p}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {boards.map((cards) => (
          <tr key={cards}>
            <th scope="row">{t("games.cards", { cards })}</th>
            {PLAYERS.map((p) => {
              const g = bots.find((x) => x.cards === cards && x.player.name === p);
              return (
                <td key={p}>
                  {g ? <Link to={`/${locale}/replays/${g.id}`}>{t("games.turns", { turns: g.turns })}</Link> : "—"}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
