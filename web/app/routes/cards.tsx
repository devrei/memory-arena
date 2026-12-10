import { data } from "react-router";

import { ImageSet } from "~/components/ImageSet";
import { isLocale } from "~/i18n/locales";
import { useT } from "~/i18n/useT";
import { readAnswerKey } from "~/lib/key.server";
import { metaText, pageMeta, pageTitle } from "~/lib/meta";
import page from "~/styles/page.module.css";

import type { Route } from "./+types/cards";

export function loader({ params }: Route.LoaderArgs) {
  if (!isLocale(params.lang)) throw data(null, { status: 404 });
  return { images: readAnswerKey().images };
}

export function meta({ params }: Route.MetaArgs) {
  return pageMeta({
    lang: params.lang,
    path: "cards",
    title: pageTitle(params.lang, "titles.cards"),
    description: metaText(params.lang, "descriptions.cards"),
  });
}

export default function Cards({ loaderData }: Route.ComponentProps) {
  const t = useT();
  return (
    <main className={page.page}>
      <section className={page.section}>
        <h1 className={page.title}>{t("home.imagesTitle")}</h1>
        <p className={page.lead}>{t("home.imagesLead", { count: loaderData.images.length })}</p>
        <ImageSet images={loaderData.images} />
      </section>
    </main>
  );
}
