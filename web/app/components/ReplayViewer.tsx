import { useEffect, useMemo, useState } from "react";

import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import type { Analytics } from "~/lib/local-recording";
import { type Mistake, mistakes } from "~/lib/mistakes";
import { boardAt, flipAt, sameCaption, totalSteps, type Replay } from "~/lib/replay";

import { type CardImage, ReplayBoard } from "./ReplayBoard";
import { LangChainAnalytics } from "./LangChainAnalytics";
import styles from "./ReplayViewer.module.css";

// Flips a second. The slow speed lets a person follow each card; the fast
// ones are for the long random games.
const SPEEDS = [1, 2, 5, 20] as const;

/** Steps through a recorded game one flip at a time, or plays it. */
export function ReplayViewer({
  replay,
  images,
  analytics,
}: {
  replay: Replay;
  images: Record<ImageId, CardImage>;
  analytics?: Analytics;
}) {
  const t = useT();
  const total = totalSteps(replay);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(SPEEDS[0]);
  // Worked out once: a game's mistakes never change.
  const wasted = useMemo(() => mistakes(replay), [replay]);

  // While playing, move one flip on at the chosen speed; stop at the end.
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setStep((s) => {
        if (s + 1 >= total) setPlaying(false);
        return Math.min(s + 1, total);
      });
    }, 1000 / speed);
    return () => clearInterval(timer);
  }, [playing, speed, total]);

  const go = (s: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(s, total)));
  };

  const board = boardAt(replay, step);
  const atEnd = step === total;

  // The controls come first in the page, so Play is on screen without
  // scrolling: beside the board on a wide screen, above it on a phone.
  return (
    <div className={styles.frame}>
      <div className={styles.viewer}>
        <div className={styles.controls}>
          <div className={styles.buttons}>
            <button
              type="button"
              className={`${styles.button} ${styles.primary}`}
              onClick={() => (atEnd ? go(0) : setPlaying(!playing))}
            >
              {playing
                ? t("replay.pause")
                : atEnd
                  ? t("replay.again")
                  : t("replay.play")}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => go(0)}
              disabled={step === 0}
            >
              {t("replay.start")}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => go(step - 1)}
              disabled={step === 0}
            >
              {t("replay.back")}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => go(step + 1)}
              disabled={atEnd}
            >
              {t("replay.next")}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => go(total)}
              disabled={atEnd}
            >
              {t("replay.end")}
            </button>
          </div>
          <label className={styles.field}>
            {t("replay.speed")}
            <select
              className={styles.select}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {SPEEDS.map((n) => (
                <option key={n} value={n}>
                  {t("replay.perSecond", { n })}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className={styles.stats}>
          <span>
            {t("replay.turnOf", {
              turn: board.turn,
              turns: replay.turns.length,
            })}
          </span>
          <span>
            {t("replay.pairsOf", {
              found: board.pairsFound,
              pairs: replay.size.cards / 2,
            })}
          </span>
        </p>

        <div className={styles.board}>
          <ReplayBoard
            size={replay.size}
            layout={replay.layout}
            board={board}
            images={images}
          />
        </div>

        {/* Read aloud on each step, but not while playing: it would never stop. */}
        <p className={styles.caption} aria-live={playing ? "off" : "polite"}>
          <Caption replay={replay} step={step} images={images} wasted={wasted} />
        </p>

        <label className={styles.scrub}>
          <span>{t("replay.flipOf", { step, steps: total })}</span>
          <input
            type="range"
            min={0}
            max={total}
            value={step}
            onChange={(e) => go(Number(e.target.value))}
            className={styles.range}
          />
        </label>
      </div>
      <LangChainAnalytics analytics={analytics} />
    </div>
  );
}

/**
 * What just happened, in words. In an AI game it also says what vision told
 * the player about the card, which is all the player knew of it.
 */
function Caption({
  replay,
  step,
  images,
  wasted,
}: {
  replay: Replay;
  step: number;
  images: Record<ImageId, CardImage>;
  wasted: (Mistake | null)[];
}) {
  const t = useT();
  const flip = flipAt(replay, step);
  if (!flip)
    return <>{t("replay.captionStart", { cards: replay.size.cards })}</>;

  const turn = Math.ceil(step / 2);
  const label = (pos: number) => images[replay.layout[pos - 1]].label;
  const shown = t("replay.captionFlip", {
    turn,
    pos: flip.pos,
    label: label(flip.pos),
  });
  const said = replay.vision && (
    <span className={styles.vision}>
      {t("replay.visionSaid", { caption: replay.vision.captions[replay.layout[flip.pos - 1]] })}
    </span>
  );
  if (!flip.second)
    return (
      <>
        {shown}
        {said}
      </>
    );

  const other = flip.turn.first;
  // A wasted turn is explained once both of its cards are showing.
  const mistake = wasted[turn - 1];
  const result = flip.turn.match
    ? t("replay.captionMatch", { other })
    : t("replay.captionMiss", { other, label: label(other) });
  return (
    <>
      {shown}
      {said} <strong>{result}</strong>
      {mistake ? (
        <span className={styles.mistake} data-type={mistake.type}>
          <strong>{t(`replay.mistake.${mistake.type}`)}</strong>{" "}
          {t(`replay.reason.${mistake.reason}`, { first: flip.turn.first, second: flip.turn.second, partner: mistake.partner })}
        </span>
      ) : (
        sameCaption(replay, flip.turn.first, flip.turn.second) && (
          <span className={styles.same}>{t("replay.sameCaption")}</span>
        )
      )}
    </>
  );
}
