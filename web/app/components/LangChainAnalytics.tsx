import { Link } from "react-router";

import { useLocale, useT } from "~/i18n/useT";
import { summarizeAnalytics, type Analytics } from "~/lib/local-recording";

import styles from "./LangChainAnalytics.module.css";

function CallIcon({ kind }: { kind: "model" | "tool" }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {kind === "model" ? (
        <><rect x="5" y="5" width="14" height="14" rx="3" /><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 9h6v6H9z" /></>
      ) : (
        <path d="M14 6a5 5 0 0 0-6 6L3 17a2.1 2.1 0 0 0 3 3l5-5a5 5 0 0 0 6-6l-3 3-3-3z" />
      )}
    </svg>
  );
}

export function LangChainAnalytics({ analytics }: { analytics?: Analytics }) {
  const t = useT();
  const locale = useLocale();
  const events = analytics?.events;
  const summary = events && summarizeAnalytics(events);
  const maxDuration = summary ? Math.max(0, ...summary.durations.map((group) => group.totalMs)) : 0;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const duration = (ms: number) => ms >= 1000
    ? t("analytics.seconds", { seconds: number.format(ms / 1000) })
    : t("analytics.milliseconds", { ms: number.format(ms) });
  return (
    <section className={styles.panel} aria-labelledby="analytics-title">
      <h2 id="analytics-title">{t("analytics.title")}</h2>
      {!events || !summary ? (
        <>
          <p>{t("analytics.unavailable")}</p>
          <Link className={styles.exampleLink} to={`/${locale}/replays/gpt-oss-20b-30-seed1-langchain`}>
            {t("analytics.viewExample")}
          </Link>
        </>
      ) : (
        <>
          {analytics.source === "scripted-demo" && <p><strong>{t("analytics.demo")}</strong></p>}
          <p>{t("analytics.explanation")}</p>
          <div className={styles.metrics}>
            <div className={styles.metric}>
              <CallIcon kind="model" />
              <span>{t("analytics.modelCalls")}</span><strong>{summary.models}</strong>
            </div>
            <div className={styles.metric}>
              <CallIcon kind="tool" />
              <span>{t("analytics.toolCalls")}</span><strong>{summary.tools}</strong>
            </div>
            <div className={styles.metric} data-error={summary.errors > 0}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3zM12 9v5m0 3h.01" /></svg>
              <span>{t("analytics.errors")}</span><strong>{summary.errors}</strong>
            </div>
          </div>
          <div className={styles.chart}>
            <h3>{t("analytics.durationTitle")}</h3>
            <p className={styles.chartHelp}>{t("analytics.durationHelp")}</p>
            {summary.durations.some((group) => group.timed > 0) ? (
              <ul className={styles.bars}>
                {summary.durations.map((group) => (
                  <li key={group.name}>
                    <div className={styles.barHeading}>
                      <strong>{t(`analytics.event.${group.name}`)}</strong>
                      <span>{group.timed ? duration(group.totalMs) : t("analytics.noTiming")}</span>
                    </div>
                    <div className={styles.track} aria-hidden="true">
                      <span data-kind={group.name} style={{ width: `${maxDuration ? group.totalMs / maxDuration * 100 : 0}%` }} />
                    </div>
                    <span className={styles.barDetail}>
                      {t("analytics.timedCalls", { timed: group.timed, calls: group.calls })}
                      {group.timed > 0 && ` · ${t("analytics.average", { duration: duration(group.totalMs / group.timed) })}`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p>{t("analytics.noTiming")}</p>}
          </div>
          <details>
            <summary>{t("analytics.timeline")}</summary>
            <ol className={styles.timeline}>
              {events.map((event, index) => (
                <li key={index} data-kind={event.kind}>
                  <span className={styles.timelineIcon}><CallIcon kind={event.kind} /></span>
                  <div className={styles.timelineContent}>
                    <span className={styles.timelineNumber} aria-hidden="true">{index + 1}.</span>
                    <strong>{t(`analytics.event.${event.name}`)}</strong>
                    <span className={styles.timelineStatus} data-status={event.status}>{t(`analytics.status.${event.status}`)}</span>
                    {event.durationMs !== null && <span className={styles.timelineDuration}>{t("analytics.milliseconds", { ms: event.durationMs })}</span>}
                  </div>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}
