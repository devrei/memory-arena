package replay_test

import (
	"os"
	"path/filepath"
	"testing"

	"memory-arena/replay"
)

// The committed replays, in the repo's replays/ folder.
func committed(t *testing.T) map[string][]byte {
	t.Helper()
	paths, err := filepath.Glob(filepath.Join("..", "..", "replays", "*.json"))
	if err != nil || len(paths) == 0 {
		t.Fatalf("no replays found: %v", err)
	}
	out := map[string][]byte{}
	for _, p := range paths {
		b, err := os.ReadFile(p)
		if err != nil {
			t.Fatal(err)
		}
		out[p] = b
	}
	return out
}

func TestEveryCommittedReplayIsTrue(t *testing.T) {
	for path, b := range committed(t) {
		r, err := replay.Decode(b)
		if err != nil {
			t.Errorf("%s: %v", path, err)
			continue
		}
		if want := r.ID() + ".json"; filepath.Base(path) != want {
			t.Errorf("%s: file should be named %s", path, want)
		}
	}
}

// Each change below turns a true replay into a false one; Check must notice.
func TestAnEditedReplayFails(t *testing.T) {
	for path, b := range committed(t) {
		edits := map[string]func(r *replay.Replay){
			"a match flag flipped": func(r *replay.Replay) { r.Turns[0].Match = !r.Turns[0].Match },
			"the last turn cut":    func(r *replay.Replay) { r.Turns = r.Turns[:len(r.Turns)-1] },
			// The player must be one of the two shapes the site can show.
			"an unknown kind": func(r *replay.Replay) { r.Player.Kind = "robot" },
			"an unknown via":  func(r *replay.Replay) { r.Player.Via = "post" },
			"the other kind": func(r *replay.Replay) { // a bot called an AI, or the reverse
				if r.Player.Kind == replay.Bot {
					r.Player.Kind = replay.Agent
				} else {
					r.Player.Kind = replay.Bot
				}
			},
			"two cards swapped": func(r *replay.Replay) {
				a, b := r.Turns[0].First-1, r.Turns[0].Second-1
				if r.Turns[0].Match { // swap a matched card with one from a different pair
					b = r.Turns[len(r.Turns)-1].First - 1
				}
				r.Layout[a], r.Layout[b] = r.Layout[b], r.Layout[a]
			},
		}
		for name, edit := range edits {
			r, err := replay.Decode(b)
			if err != nil {
				t.Fatal(err)
			}
			edit(&r)
			if replay.Check(r) == nil {
				t.Errorf("%s with %s: Check did not notice", path, name)
			}
		}
	}
}

func TestSlug(t *testing.T) {
	for in, want := range map[string]string{
		"perfect-memory":  "perfect-memory",
		"random":          "random",
		"gpt-oss:20b":     "gpt-oss-20b",
		"Claude Opus 5.5": "claude-opus-5-5",
	} {
		if got := replay.Slug(in); got != want {
			t.Errorf("Slug(%q) = %q, want %q", in, got, want)
		}
	}
}
