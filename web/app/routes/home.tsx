import { data } from "react-router";

import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";

import type { Route } from "./+types/home";
import styles from "./home.module.css";

// With ssr: false this loader runs once per language at build time.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  return null;
}

export function meta({ params }: Route.MetaArgs) {
  const ko = params.lang === "ko";
  return [{ title: ko ? "메모리 아레나" : "Memory Arena" }];
}

export default function Home() {
  const t = useT();
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{t("home.title")}</h1>
      <p className={styles.lead}>{t("home.lead")}</p>
    </main>
  );
}
