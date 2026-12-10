import { useT } from "~/i18n/useT";
import { byTheme, type ImageEntry } from "~/lib/images";

import styles from "./ImageSet.module.css";

/** The 50 images by theme, each with its label from the answer key. */
export function ImageSet({ images }: { images: ImageEntry[] }) {
  const t = useT();
  return (
    <div className={styles.themes}>
      {[...byTheme(images)].map(([theme, list]) => (
        <div key={theme} className={styles.theme}>
          <h3 className={styles.themeName}>{t(`home.themes.${theme}`)}</h3>
          <ul className={styles.grid}>
            {list.map((img) => (
              <li key={img.id} className={styles.item} data-group={img.group}>
                <img
                  src={`${import.meta.env.BASE_URL}images/${img.id}.webp`}
                  alt={img.description}
                  width={160}
                  height={160}
                  loading="lazy"
                  className={styles.image}
                />
                <span className={styles.label}>{img.label.replaceAll("-", " ")}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
