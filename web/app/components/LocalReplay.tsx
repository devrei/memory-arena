import { useRef, useState } from "react";

import { useT } from "~/i18n/useT";
import type { ImageId } from "~/lib/images";
import { parseAnalytics, parseLocalReplay, sha256, type Analytics } from "~/lib/local-recording";
import type { Replay } from "~/lib/replay";

import type { CardImage } from "./ReplayBoard";
import { ReplayViewer } from "./ReplayViewer";
import styles from "./LocalReplay.module.css";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function LocalReplay({ images }: { images: Record<ImageId, CardImage> }) {
  const t = useT();
  const [recording, setRecording] = useState<{ replay: Replay; hash: string }>();
  const [analytics, setAnalytics] = useState<Analytics>();
  const [error, setError] = useState("");
  const selection = useRef(0);
  const analyticsSelection = useRef(0);

  async function loadReplay(file: File | undefined) {
    const current = ++selection.current;
    analyticsSelection.current++;
    setRecording(undefined);
    setAnalytics(undefined);
    setError("");
    if (!file) return;
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error("File too large");
      const bytes = await file.arrayBuffer();
      const replay = parseLocalReplay(JSON.parse(new TextDecoder().decode(bytes)), new Set(Object.keys(images)));
      const hash = await sha256(bytes);
      if (current === selection.current) setRecording({ replay, hash });
    } catch {
      if (current === selection.current) setError(t("analytics.invalidReplay"));
    }
  }

  async function loadAnalytics(file: File | undefined) {
    const current = ++analyticsSelection.current;
    setAnalytics(undefined);
    setError("");
    if (!file || !recording) return;
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error("File too large");
      const data = parseAnalytics(JSON.parse(await file.text()), recording.hash);
      if (current === analyticsSelection.current) setAnalytics(data);
    } catch {
      if (current === analyticsSelection.current) setError(t("analytics.invalidAnalytics"));
    }
  }

  return (
    <section className={styles.section} aria-labelledby="local-replay-title">
      <h2 id="local-replay-title">{t("analytics.localTitle")}</h2>
      <p>{t("analytics.localHelp")}</p>
      <label>
        {t("analytics.replayFile")}{" "}
        <input type="file" accept=".json,application/json" onChange={(event) => void loadReplay(event.target.files?.[0])} />
      </label>
      {recording && (
        <>
          <label>
            {t("analytics.analyticsFile")}{" "}
            <input key={recording.hash} type="file" accept=".json,application/json" onChange={(event) => void loadAnalytics(event.target.files?.[0])} />
          </label>
          <ReplayViewer key={recording.hash} replay={recording.replay} images={images} analytics={analytics} />
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
