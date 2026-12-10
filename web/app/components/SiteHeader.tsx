import { useSyncExternalStore } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";

import { HTML_LANG, LANGUAGES, LANGUAGES_SHORT, LOCALES } from "~/i18n/locales";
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

/** Brand, section links, language switch and theme switch. */
export function SiteHeader() {
  const t = useT();
  const locale = useLocale();
  const { pathname } = useLocation();
  const theme = useSyncExternalStore(subscribe, readTheme, () => "auto" as Theme);
  // The same page in another language: swap the first part of the path.
  // No trailing slash: "/ko/" would ask the static build for data it does not have.
  const rest = pathname.split("/").slice(2).filter(Boolean);
  const inLanguage = (l: string) => "/" + [l, ...rest].join("/");
  const navigate = useNavigate();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to={`/${locale}`} className={styles.brand}>
          <BrandMark />
          <span className={styles.brandText}>{t("meta.title")}</span>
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
          {/* Wide screens: one button per language. Phones: a menu, which
              fits however many languages there are. */}
          <nav aria-label={t("header.language")} className={`${styles.segmented} ${styles.languageButtons}`}>
            {LOCALES.map((l) => (
              <Link
                key={l}
                to={inLanguage(l)}
                lang={HTML_LANG[l]}
                aria-current={l === locale ? "page" : undefined}
                className={styles.segment}
              >
                {LANGUAGES[l]}
              </Link>
            ))}
          </nav>
          <select
            className={styles.languageMenu}
            aria-label={t("header.language")}
            value={locale}
            onChange={(e) => navigate(inLanguage(e.target.value))}
          >
            {LOCALES.map((l) => (
              <option key={l} value={l} lang={HTML_LANG[l]}>
                {LANGUAGES_SHORT[l]}
              </option>
            ))}
          </select>
          {/* Three buttons rather than a menu: one tap, and the choice is
              always in view. aria-pressed tells screen readers which is on. */}
          <div role="group" aria-label={t("header.theme")} className={styles.segmented}>
            {THEMES.map((th) => (
              <button
                key={th}
                type="button"
                className={styles.segment}
                aria-pressed={theme === th}
                aria-label={t(`header.themes.${th}`)}
                title={t(`header.themes.${th}`)}
                onClick={() => chooseTheme(th)}
              >
                <ThemeIcon theme={th} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}

/** Four cards in a 2×2 grid, one turned face up: the game in a glance. */
function BrandMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 24 24" aria-hidden="true">
      <rect className={styles.markBack} x="1" y="1" width="10" height="10" rx="2.5" />
      <rect className={styles.markBack} x="13" y="1" width="10" height="10" rx="2.5" />
      <rect className={styles.markBack} x="1" y="13" width="10" height="10" rx="2.5" />
      <rect className={styles.markUp} x="13" y="13" width="10" height="10" rx="2.5" />
    </svg>
  );
}

/** Device (a screen), Light (a sun) and Night (a moon). */
function ThemeIcon({ theme }: { theme: Theme }) {
  const common = {
    viewBox: "0 0 24 24",
    width: 16,
    height: 16,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (theme === "auto")
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </svg>
    );
  if (theme === "light")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </svg>
  );
}
