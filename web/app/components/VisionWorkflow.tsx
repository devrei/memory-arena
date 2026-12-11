import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import { VISION_RUN } from "~/lib/vision-run";

import styles from "./VisionWorkflow.module.css";

/**
 * The vision step: the Roboflow workflow every flipped card goes through,
 * drawn as a diagram, with the figures and the weak spots from the real run
 * and the workflow's own definition.
 */
export function VisionWorkflow({
  workflow,
  source,
  labels,
}: {
  workflow: string;
  source: string;
  labels: Record<ImageId, string>; // image id -> label, for the pictures' alt text
}) {
  const t = useT();
  const run = VISION_RUN;
  const image = (id: string) => `${import.meta.env.BASE_URL}images/${id}.webp`;
  return (
    <>
      <figure className={styles.diagram}>
        <div className={styles.input}>
          <strong>{t("how.workflow.input")}</strong>
          <span>{t("how.workflow.inputNote")}</span>
        </div>
        <div className={styles.branches}>
          {(["clip", "florence"] as const).map((b) => (
            <div key={b} className={styles.branch}>
              <div className={styles.block}>
                <strong>{t(`how.workflow.${b}.name`)}</strong>
                <code>{t(`how.workflow.${b}.block`)}</code>
              </div>
              <div className={styles.output}>
                {t(`how.workflow.${b}.output`, { n: run.embeddingSize })}
              </div>
            </div>
          ))}
        </div>
        <figcaption className={styles.figcaption}>{t("how.workflow.figcaption")}</figcaption>
      </figure>

      <ul className={styles.facts}>
        <li>
          <strong>{run.images}</strong>
          <span>{t("how.workflow.facts.images")}</span>
        </li>
        <li>
          <strong>{run.credits}</strong>
          <span>{t("how.workflow.facts.credits", { calls: run.calls })}</span>
        </li>
        <li>
          <strong>{t("how.workflow.facts.secondsValue", { s: run.medianSeconds })}</strong>
          <span>{t("how.workflow.facts.seconds")}</span>
        </li>
        <li>
          <strong>{run.captions}</strong>
          <span>{t("how.workflow.facts.captions", { images: run.images })}</span>
        </li>
      </ul>
      <p className={styles.note}>{t("how.workflow.same", { date: run.recordedAt })}</p>

      <h3 className={styles.subTitle}>{t("how.workflow.sharedTitle")}</h3>
      <p className={styles.note}>{t("how.workflow.sharedLead")}</p>
      <ul className={styles.shared}>
        {run.shared.map((s) => (
          <li key={s.ids.join("-")} className={styles.pair}>
            <div className={styles.pictures}>
              {s.ids.map((id) => (
                <figure key={id}>
                  <img src={image(id)} alt={labels[id]} width={96} height={96} loading="lazy" />
                  <figcaption>{labels[id]}</figcaption>
                </figure>
              ))}
            </div>
            <q className={styles.caption}>{s.caption}</q>
          </li>
        ))}
      </ul>
      <p className={styles.note}>{t("how.workflow.embeddingNote")}</p>

      <details className={styles.definition}>
        <summary>{t("how.workflow.definition")}</summary>
        <p className={styles.note}>{t("how.workflow.definitionNote")}</p>
        <pre className={styles.code}>
          <code>{workflow}</code>
        </pre>
        <a href={source} className={styles.source}>
          {t("how.workflow.source")}
        </a>
      </details>
    </>
  );
}
