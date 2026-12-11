import { data, Link } from "react-router";

import { MistakeTypes } from "~/components/MistakeTypes";
import { VisionWorkflow } from "~/components/VisionWorkflow";
import { WorkflowEval } from "~/components/WorkflowEval";
import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import { readAnswerKey } from "~/lib/key.server";
import { metaText, pageMeta, pageTitle } from "~/lib/meta";
import { VISION_RUN } from "~/lib/vision-run";
import { WORKFLOW_EVAL } from "~/lib/workflow-eval";
import { readWorkflow, WORKFLOW_SOURCE } from "~/lib/workflow.server";
import page from "~/styles/page.module.css";

import type { Route } from "./+types/how";
import styles from "./how.module.css";

const STEPS = ["engine", "pick", "vision", "memory", "score"] as const;
const BOARDS = ["30", "50", "100"] as const;

// Build time only: the workflow file and the labels of the pictures shown.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  const shown = new Set<ImageId>([
    ...VISION_RUN.shared.flatMap((s) => s.ids),
    ...WORKFLOW_EVAL.pairs.flatMap((p) => [p.a, p.b]),
  ]);
  const labels: Record<ImageId, string> = {};
  for (const im of readAnswerKey().images) {
    if (!shown.has(im.id)) continue;
    // Object labels are short ("windsor"), so add the kind of thing from
    // the group ("object-chair"): "windsor chair".
    const kind = im.theme === "object" ? im.group.replace(/^object-/, "") : "";
    const label = im.label.replaceAll("-", " ");
    labels[im.id] = kind && !label.includes(kind) ? `${label} ${kind}` : label;
  }
  return { workflow: readWorkflow(), source: WORKFLOW_SOURCE, labels };
}

export function meta({ params }: Route.MetaArgs) {
  return pageMeta({
    lang: params.lang,
    path: "how",
    title: pageTitle(params.lang, "titles.how"),
    description: metaText(params.lang, "descriptions.how"),
  });
}

export default function How({ params, loaderData }: Route.ComponentProps) {
  const t = useT();
  return (
    <main className={page.page}>
      <section className={page.section}>
        <h1 className={page.title}>{t("how.title")}</h1>
        <p className={page.lead}>{t("how.lead")}</p>
      </section>

      <section className={page.section} aria-labelledby="turn-title">
        <h2 id="turn-title" className={page.sectionTitle}>
          {t("how.turnTitle")}
        </h2>
        <ol className={styles.steps}>
          {STEPS.map((s) => (
            <li key={s} className={styles.step}>
              <h3 className={styles.stepName}>{t(`how.steps.${s}.name`)}</h3>
              <p className={styles.stepText}>{t(`how.steps.${s}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={page.section} aria-labelledby="vision-title">
        <h2 id="vision-title" className={page.sectionTitle}>
          {t("how.workflow.title")}
        </h2>
        <p className={page.lead}>{t("how.workflow.lead")}</p>
        <VisionWorkflow {...loaderData} />
      </section>

      <section className={page.section} aria-labelledby="eval-title">
        <h2 id="eval-title" className={page.sectionTitle}>
          {t("how.eval.title")}
        </h2>
        <p className={page.lead}>{t("how.eval.lead")}</p>
        <WorkflowEval labels={loaderData.labels} />
      </section>

      <section className={page.section} aria-labelledby="mistakes-title">
        <h2 id="mistakes-title" className={page.sectionTitle}>
          {t("how.mistakesTitle")}
        </h2>
        <p className={page.lead}>{t("how.mistakesLead")}</p>
        <MistakeTypes />
      </section>

      <section className={page.section} aria-labelledby="boards-title">
        <h2 id="boards-title" className={page.sectionTitle}>
          {t("how.boardsTitle")}
        </h2>
        <p className={page.lead}>{t("how.boardsLead")}</p>
        <ul className={styles.boards}>
          {BOARDS.map((b) => (
            <li key={b} className={styles.board}>
              <strong>{t(`how.boards.${b}.name`)}</strong>
              <span>{t(`how.boards.${b}.text`)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={page.section} aria-labelledby="status-title">
        <h2 id="status-title" className={page.sectionTitle}>
          {t("how.statusTitle")}
        </h2>
        <ul className={styles.status}>
          <li data-done="true">{t("how.status.game")}</li>
          <li data-done="true">{t("how.status.bots")}</li>
          <li data-done="true">{t("how.status.replays")}</li>
          <li data-done="true">{t("how.status.vision")}</li>
          <li data-done="true">{t("how.status.agent")}</li>
          <li data-done="true">{t("how.status.mistakes")}</li>
          <li>{t("how.status.live")}</li>
        </ul>
        <p>
          <Link to={`/${params.lang}/games`} className={page.textLink}>
            {t("how.gamesLink")}
          </Link>
        </p>
      </section>
    </main>
  );
}
