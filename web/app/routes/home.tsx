import { readFileSync } from "node:fs";
import path from "node:path";

import { data } from "react-router";

import { ImageSet } from "~/components/ImageSet";
import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import type { AnswerKey } from "~/lib/images";

import type { Route } from "./+types/home";
import styles from "./home.module.css";

// With ssr: false this loader runs once per language at build time, and its
// result is written into the page: the static site reads no files later.
export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  const file = path.join(process.cwd(), "..", "assets", "images", "images.json");
  const key = JSON.parse(readFileSync(file, "utf8")) as AnswerKey;
  return { images: key.images };
}

export function meta({ params }: Route.MetaArgs) {
  const ko = params.lang === "ko";
  return [{ title: ko ? "메모리 아레나" : "Memory Arena" }];
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const t = useT();
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{t("home.title")}</h1>
      <p className={styles.lead}>{t("home.lead")}</p>
      <section className={styles.section} aria-labelledby="images">
        <h2 id="images" className={styles.sectionTitle}>
          {t("home.imagesTitle")}
        </h2>
        <p className={styles.lead}>{t("home.imagesLead", { count: loaderData.images.length })}</p>
        <ImageSet images={loaderData.images} />
      </section>
    </main>
  );
}
