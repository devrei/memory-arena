import { useT } from "~/i18n/useT";

import styles from "./MistakeTypes.module.css";

const TYPES = ["vision", "memory", "strategy"] as const;

/** The three kinds of mistake, each named in words as well as colour. */
export function MistakeTypes() {
  const t = useT();
  return (
    <ul className={styles.list}>
      {TYPES.map((type) => (
        <li key={type} className={styles.item} data-type={type}>
          <h3 className={styles.name}>{t(`mistakes.${type}.name`)}</h3>
          <p className={styles.text}>{t(`mistakes.${type}.text`)}</p>
        </li>
      ))}
    </ul>
  );
}
