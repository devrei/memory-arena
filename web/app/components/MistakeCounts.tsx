import { useT } from "~/i18n/useT";
import { MISTAKE_TYPES, type MistakeType } from "~/lib/mistakes";

import styles from "./MistakeCounts.module.css";

/**
 * A game's wasted turns by cause, each named in words as well as colour.
 * Kinds with none are left out.
 */
export function MistakeCounts({ counts }: { counts: Record<MistakeType, number> }) {
  const t = useT();
  const shown = MISTAKE_TYPES.filter((type) => counts[type] > 0);
  if (shown.length === 0) return <span className={styles.none}>{t("mistakes.none")}</span>;
  return (
    <span className={styles.counts}>
      <span className={styles.label}>{t("mistakes.wasted")}</span>
      {shown.map((type) => (
        <span key={type} className={styles.count} data-type={type}>
          {t(`mistakes.count.${type}`, { n: counts[type] })}
        </span>
      ))}
    </span>
  );
}
