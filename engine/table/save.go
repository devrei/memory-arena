package table

import (
	"encoding/json"
	"os"
	"path/filepath"
	"time"

	"memory-arena/replay"
)

// Save keeps one AI game in its own folder, <out>/<time>-<replay id>/:
// log.json always, and replay.json only for a finished game, checked
// against the rules before it is written. It returns the folder.
func Save(out string, started time.Time, r replay.Replay, log any, finished bool) (string, error) {
	dir := filepath.Join(out, started.Format("2006-01-02T150405")+"-"+r.ID())
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	b, err := json.MarshalIndent(log, "", "  ")
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(filepath.Join(dir, "log.json"), append(b, '\n'), 0o644); err != nil {
		return "", err
	}
	if !finished {
		return dir, nil
	}
	rb, err := replay.Encode(r)
	if err != nil {
		return dir, err
	}
	return dir, os.WriteFile(filepath.Join(dir, "replay.json"), rb, 0o644)
}
