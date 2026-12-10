import { useEffect } from "react";
import { Link, useNavigate } from "react-router";

import { DEFAULT_LOCALE, HTML_LANG, LANGUAGES, LOCALES } from "~/i18n/locales";

// Search engines may follow this page's links but should not list it:
// it is only a way in to the real pages, which each have their own address.
export function meta() {
  return [
    { title: "Memory Arena" },
    { name: "description", content: "Choose a language · 언어를 고르세요 · Elige un idioma" },
    { name: "robots", content: "noindex, follow" },
  ];
}

// "/" has no language. A static site cannot redirect on the server, so the
// browser picks the visitor's language; the links are there if it cannot.
export default function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    // "es-MX", "es-ES" and "es" all go to the Spanish pages.
    const wanted = navigator.language.slice(0, 2);
    navigate(`/${LOCALES.find((l) => l === wanted) ?? DEFAULT_LOCALE}`, { replace: true });
  }, [navigate]);
  return (
    <main style={{ padding: "var(--space-6)" }}>
      <p>Choose a language · 언어를 고르세요 · Elige un idioma</p>
      <ul>
        {LOCALES.map((l) => (
          <li key={l}>
            <Link to={`/${l}`} lang={HTML_LANG[l]}>
              {LANGUAGES[l]}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
