// Page titles: "<page> · Memory Arena" in the page's language.
const SITE = { en: "Memory Arena", ko: "메모리 아레나" };

export function pageTitle(lang: string | undefined, page?: { en: string; ko: string }) {
  const ko = lang === "ko";
  const site = ko ? SITE.ko : SITE.en;
  return page ? `${ko ? page.ko : page.en} · ${site}` : site;
}
