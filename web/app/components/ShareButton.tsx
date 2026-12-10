import { useState } from "react";
import { useLocation } from "react-router";

import { useT } from "~/i18n/useT";
import { SITE_URL } from "~/lib/meta";

import styles from "./ShareButton.module.css";

type Status = "idle" | "copied" | "failed";

/**
 * Shares the page's public address. Where the device has a share sheet
 * (phones, Safari, recent Chrome) it opens that; elsewhere it copies the
 * link. The address is always the published one, even on a local server.
 */
export function ShareButton({ title }: { title: string }) {
  const t = useT();
  const { pathname } = useLocation();
  const url = SITE_URL + pathname.replace(/\/$/, "");
  const [status, setStatus] = useState<Status>("idle");

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        // Closing the share sheet is not an error; anything else falls
        // through to copying the link.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <span className={styles.wrap}>
      <button type="button" className={styles.button} onClick={share}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" className={styles.icon}>
          <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
        {t("share.button")}
      </button>
      {/* Says what happened, also to screen readers. When copying fails the
          link is shown, so it can still be copied by hand. */}
      <span className={styles.status} role="status">
        {status === "copied" && t("share.copied")}
        {status === "failed" && (
          <>
            {t("share.failed")} <span className={styles.url}>{url}</span>
          </>
        )}
      </span>
    </span>
  );
}
