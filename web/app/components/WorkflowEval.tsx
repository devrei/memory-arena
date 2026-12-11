import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import { evalScore, WORKFLOW_EVAL, type EvalMethod } from "~/lib/workflow-eval";

import styles from "./WorkflowEval.module.css";

const METHODS = ["captions", "clip"] as const;
const KINDS = ["look-alike", "different", "same"] as const;
// The worked example in the diagram: the red birds, which the caption
// method calls the same picture.
const EXAMPLE = WORKFLOW_EVAL.pairs[0];
const EXAMPLE_CAPTION = "In this image we can see a bird on the branch.";

/**
 * The Roboflow Workflow Eval: two ways of asking "are these the same
 * picture?", drawn for readers who have never seen a vision model, then the
 * score and every pair tested.
 */
export function WorkflowEval({ labels }: { labels: Record<ImageId, string> }) {
  const t = useT();
  const run = WORKFLOW_EVAL;
  const image = (id: string) => `${import.meta.env.BASE_URL}images/${id}.webp`;
  const mark = (ok: boolean) => (ok ? "✓" : "✗");
  return (
    <>
      <figure className={styles.diagram}>
        <div className={styles.question}>
          <div className={styles.pictures}>
            {[EXAMPLE.a, EXAMPLE.b].map((id) => (
              <img key={id} src={image(id)} alt={labels[id]} width={80} height={80} loading="lazy" />
            ))}
          </div>
          <strong>{t("how.eval.question")}</strong>
          <span className={styles.truth}>{t("how.eval.truth")}</span>
        </div>
        <div className={styles.lanes}>
          {METHODS.map((m) => (
            <div key={m} className={styles.lane}>
              <div className={styles.method}>
                <strong>{t(`how.eval.${m}.name`)}</strong>
                <span>{t(`how.eval.${m}.how`, { threshold: run.threshold })}</span>
              </div>
              <div className={styles.example}>
                {m === "captions" ? (
                  <q className={styles.quote}>{EXAMPLE_CAPTION}</q>
                ) : null}
                <span>{t(`how.eval.${m}.example`)}</span>
              </div>
              <div className={styles.answer} data-ok={String(EXAMPLE[m])}>
                <span aria-hidden="true">{mark(EXAMPLE[m])}</span> {t(`how.eval.${m}.answer`)}
              </div>
            </div>
          ))}
        </div>
        <figcaption className={styles.figcaption}>{t("how.eval.figcaption")}</figcaption>
      </figure>

      <ul className={styles.scores}>
        {METHODS.map((m) => (
          <Score key={m} method={m} />
        ))}
      </ul>

      <h3 className={styles.subTitle}>{t("how.eval.pairsTitle")}</h3>
      <p className={styles.note}>{t("how.eval.pairsLead")}</p>
      {KINDS.map((kind) => {
        const pairs = run.pairs.filter((p) => p.kind === kind);
        return (
          <section key={kind} className={styles.group} aria-label={t(`how.eval.kinds.${kind}`)}>
            <h4 className={styles.groupTitle}>
              {t(`how.eval.kinds.${kind}`)} <span>({pairs.length})</span>
            </h4>
            <ul className={styles.pairs}>
              {pairs.map((p) => (
                <li key={`${p.a}-${p.b}`} className={styles.pair}>
                  <div className={styles.thumbs}>
                    {[p.a, p.b].map((id, i) => (
                      <img key={i} src={image(id)} alt={labels[id]} width={56} height={56} loading="lazy" />
                    ))}
                  </div>
                  <span className={styles.names}>
                    {p.a === p.b ? labels[p.a] : `${labels[p.a]} / ${labels[p.b]}`}
                  </span>
                  <ul className={styles.marks}>
                    {METHODS.map((m) => (
                      <li key={m} data-ok={String(p[m])}>
                        <span aria-hidden="true">{mark(p[m])}</span> {t(`how.eval.${m}.short`)}
                        <span className={styles.visuallyHidden}>
                          {t(p[m] ? "how.eval.right" : "how.eval.wrong")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <p className={styles.note}>
        {t("how.eval.caveat", { threshold: run.threshold, closest: run.closestLookAlike })}
      </p>
      <p className={styles.note}>
        {t("how.eval.method", {
          date: run.recordedAt,
          captions: (run.medianMs.captions / 1000).toFixed(1),
          clip: (run.medianMs.clip / 1000).toFixed(1),
        })}
      </p>
    </>
  );
}

function Score({ method }: { method: EvalMethod }) {
  const t = useT();
  const { right, total } = evalScore(method);
  return (
    <li className={styles.score}>
      <span className={styles.scoreName}>{t(`how.eval.${method}.name`)}</span>
      <strong>{t("how.eval.scoreValue", { right, total })}</strong>
      <span className={styles.bar} aria-hidden="true">
        <span style={{ width: `${(right / total) * 100}%` }} />
      </span>
      <span className={styles.scoreNote}>
        {right === total ? t("how.eval.noMistakes") : t("how.eval.mistakes", { n: total - right })}
      </span>
    </li>
  );
}
