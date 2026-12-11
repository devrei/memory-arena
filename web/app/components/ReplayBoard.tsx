import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import type { Board, Size } from "~/lib/replay";

import styles from "./ReplayBoard.module.css";

export type CardImage = { label: string; description: string };

/**
 * The grid of cards at one step of a replay, laid out like the table game:
 * numbered left to right, top to bottom. A face-down card shows its number;
 * a face-up or found card shows its picture.
 */
export function ReplayBoard({
  size,
  layout,
  board,
  images,
}: {
  size: Size;
  layout: ImageId[];
  board: Board;
  images: Record<ImageId, CardImage>;
}) {
  const t = useT();
  return (
    <ol className={styles.board} style={{ "--cols": size.cols } as React.CSSProperties} aria-label={t("replay.boardLabel", { cards: size.cards })}>
      {board.cards.map((state, i) => {
        const pos = i + 1;
        const id = layout[i];
        const image = images[id];
        const label =
          state === "down"
            ? t("replay.cardDown", { pos })
            : t(`replay.card.${state}`, { pos, label: image.label });
        return (
          <li key={pos} className={styles.card} data-state={state} aria-label={label}>
            {state === "down" ? (
              <span className={styles.number} aria-hidden="true">
                {pos}
              </span>
            ) : (
              <>
                <img
                  src={`${import.meta.env.BASE_URL}images/${id}.webp`}
                  alt=""
                  width={160}
                  height={160}
                  className={styles.image}
                />
                <span className={styles.badge} aria-hidden="true">
                  {pos}
                </span>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}
