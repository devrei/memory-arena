import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { SiteHeader } from "./components/SiteHeader";
import { HTML_LANG } from "./i18n/locales";
import { useLocale } from "./i18n/useT";

// Runs before the page paints, so a chosen theme never flashes the other one.
// With no choice saved, tokens.css follows the device's light or dark setting.
const themeScript = `try{var t=localStorage.getItem("memory.theme");if(t==="light"||t==="night")document.documentElement.dataset.theme=t}catch(e){}`;

// The card mark as the tab icon. BASE_URL keeps it working under
// /memory-arena/ on GitHub Pages.
export const links: Route.LinksFunction = () => [
  { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const locale = useLocale();
  return (
    // The theme script below sets data-theme before React loads, so the
    // page's <html> can differ from the prerendered one on purpose.
    <html lang={HTML_LANG[locale]} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <>
      <SiteHeader />
      <Outlet />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Error";
  let details = "Something went wrong.";
  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details = error.status === 404 ? "This page does not exist." : error.statusText || details;
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
  }
  return (
    <main style={{ padding: "var(--space-6)" }}>
      {/* React moves these into <head>. An error page is never listed. */}
      <title>{message}</title>
      <meta name="robots" content="noindex" />
      <h1>{message}</h1>
      <p>{details}</p>
    </main>
  );
}
