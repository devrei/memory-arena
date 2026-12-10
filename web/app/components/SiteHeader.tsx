import { useSyncExternalStore } from "react";
import { Link, NavLink, useLocation } from "react-router";

import { LANGUAGES, LOCALES } from "~/i18n/locales";
import { useLocale, useT } from "~/i18n/useT";

import styles from "./SiteHeader.module.css";

const THEMES = ["auto", "light", "night"] as const;
type Theme = (typeof THEMES)[number];

// The theme lives on <html data-theme> (none = follow the device). Components
// read it from there and hear about changes through one window event.
const EVENT = "memory-theme";
function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}
const readTheme = (): Theme => (document.documentElement.dataset.theme as Theme | undefined) ?? "auto";

function chooseTheme(next: Theme) {
  if (next === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = next;
  try {
    if (next === "auto") localStorage.removeItem("memory.theme");
    else localStorage.setItem("memory.theme", next);
  } catch {
    // Private browsing: the choice just is not remembered.
  }
  window.dispatchEvent(new Event(EVENT));
}

// The site's sections, in the order they appear in the header.
const SECTIONS = ["games", "cards", "how"] as const;

/** Brand, section links, language links and theme picker. */
export function SiteHeader() {
  const t = useT();
  const locale = useLocale();
  const { pathname } = useLocation();
  const theme = useSyncExternalStore(subscribe, readTheme, () => "auto" as Theme);
  // The same page in another language: swap the first part of the path.
  // No trailing slash: "/ko/" would ask the static build for data it does not have.
  const rest = pathname.split("/").slice(2).filter(Boolean);
  const inLanguage = (l: string) => "/" + [l, ...rest].join("/");

  return (
    <header className={styles.header}>
      <Link to={`/${locale}`} className={styles.brand}>
        {t("meta.title")}
      </Link>
      <nav aria-label={t("header.sections")} className={styles.nav}>
        {SECTIONS.map((s) => (
          // A game's page belongs to Games, so that link stays marked there too.
          <NavLink
            key={s}
            to={`/${locale}/${s}`}
            className={({ isActive }) =>
              `${styles.navLink} ${isActive || (s === "games" && rest[0] === "replays") ? styles.navActive : ""}`
            }
          >
            {t(`header.links.${s}`)}
          </NavLink>
        ))}
      </nav>
      <div className={styles.controls}>
        <nav aria-label={t("header.language")} className={styles.languages}>
          {LOCALES.map((l) => (
            <Link key={l} to={inLanguage(l)} lang={l} aria-current={l === locale ? "page" : undefined} className={styles.language}>
              {LANGUAGES[l]}
            </Link>
          ))}
        </nav>
        <label className={styles.field}>
          {t("header.theme")}
          <select className={styles.select} value={theme} onChange={(e) => chooseTheme(e.target.value as Theme)}>
            {THEMES.map((th) => (
              <option key={th} value={th}>
                {t(`header.themes.${th}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}
