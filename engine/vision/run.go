package vision

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"

	"memory-arena/game"
)

// Result is one image and what vision made of it.
type Result struct {
	Image game.ImageID `json:"image"` // the image id: kept on this machine, never sent
	Seen
}

// Run is one recorded run of the vision step, as cmd/vision saves it.
type Run struct {
	RecordedAt string   `json:"recordedAt"`
	Models     string   `json:"models"`
	Results    []Result `json:"results"`
}

// ReadRun reads a saved run.
func ReadRun(path string) (Run, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return Run{}, err
	}
	var r Run
	if err := json.Unmarshal(b, &r); err != nil {
		return Run{}, fmt.Errorf("reading vision run %s: %w", path, err)
	}
	return r, nil
}

// LatestRun reads the newest saved run in dir that has an answer for every
// image in ids. Runs are named by the time they were made, so the newest
// sorts last.
func LatestRun(dir string, ids []game.ImageID) (Run, string, error) {
	paths, err := filepath.Glob(filepath.Join(dir, "*.json"))
	if err != nil {
		return Run{}, "", err
	}
	sort.Sort(sort.Reverse(sort.StringSlice(paths)))
	for _, p := range paths {
		r, err := ReadRun(p)
		if err != nil {
			return Run{}, "", err
		}
		if _, err := r.Captions(ids); err == nil {
			return r, p, nil
		}
	}
	return Run{}, "", fmt.Errorf("no saved vision run in %s covers all %d images: run cmd/vision -all first", dir, len(ids))
}

// Captions gives the caption vision wrote for each of the given images.
//
// In Classic mode both cards of a pair are the same picture, and the same
// picture always gets the same answer (checked on 2026-12-10: identical
// captions and embeddings), so a recorded answer is exactly what a live
// call would say, at no cost.
func (r Run) Captions(ids []game.ImageID) (map[game.ImageID]string, error) {
	have := map[game.ImageID]string{}
	for _, res := range r.Results {
		have[res.Image] = res.Caption
	}
	out := map[game.ImageID]string{}
	for _, id := range ids {
		c, ok := have[id]
		if !ok || c == "" {
			return nil, fmt.Errorf("the vision run has no caption for one of the images")
		}
		out[id] = c
	}
	return out, nil
}
