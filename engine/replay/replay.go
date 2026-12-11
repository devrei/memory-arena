// Package replay is the file format for a finished game, and the check that
// a file tells the truth.
//
// A replay holds the whole layout, so it never depends on how the random
// numbers were made. Before a replay is written, and whenever one is read,
// every turn is played again through the game rules. A file that was edited
// by hand, or written by a buggy player, fails that check.
package replay

import (
	"encoding/json"
	"fmt"
	"strings"

	"memory-arena/game"
)

// Format is bumped whenever the file layout changes.
const Format = 1

// Player says who played. Kind is "bot" for the players with no AI, and
// "agent" for an AI model, whose Name is the model ("gpt-oss:20b").
type Player struct {
	Kind string `json:"kind"`
	Name string `json:"name"`
	// Via says how an AI player was run: "ollama" (a local model, run by
	// cmd/agent, so the name is known) or "mcp" (an outside client, which
	// names its own model: self-reported, not checked).
	Via string `json:"via,omitempty"`
}

// Vision is what the vision model said about each picture in the game, so a
// viewer can show what the player was told on every flip. Only an AI player
// is told captions; the bots read the truth.
type Vision struct {
	Models     string            `json:"models"`
	RecordedAt string            `json:"recordedAt"`
	Captions   map[string]string `json:"captions"` // image id -> caption
}

// Replay is one finished game.
type Replay struct {
	Format     int         `json:"format"`
	Player     Player      `json:"player"`
	RecordedAt string      `json:"recordedAt"` // the day it was played, YYYY-MM-DD
	Seed       uint64      `json:"seed"`
	Size       game.Size   `json:"size"`
	Layout     []string    `json:"layout"` // image id at each position, from 1
	Turns      []game.Turn `json:"turns"`
	Vision     *Vision     `json:"vision,omitempty"`
}

// ID names the file: who played, on which board, with which seed. A model
// name such as "gpt-oss:20b" becomes "gpt-oss-20b", safe in a file name and
// a web address.
func (r Replay) ID() string {
	return fmt.Sprintf("%s-%d-seed%d", Slug(r.Player.Name), r.Size.Cards, r.Seed)
}

// Slug keeps lower-case letters and digits and turns every other run of
// characters into one hyphen.
func Slug(name string) string {
	var b strings.Builder
	gap := false
	for _, c := range strings.ToLower(name) {
		if c >= 'a' && c <= 'z' || c >= '0' && c <= '9' {
			if gap && b.Len() > 0 {
				b.WriteByte('-')
			}
			b.WriteRune(c)
			gap = false
			continue
		}
		gap = true
	}
	return b.String()
}

// Check plays every turn again through the rules and confirms the file
// says what really happened: legal flips, the right match on each turn,
// and a game played to the end.
func Check(r Replay) error {
	if r.Format != Format {
		return fmt.Errorf("format %d, want %d", r.Format, Format)
	}
	size, err := game.SizeFor(r.Size.Cards)
	if err != nil {
		return err
	}
	if size != r.Size {
		return fmt.Errorf("board %+v is not the standard %d-card grid", r.Size, r.Size.Cards)
	}
	g, err := game.FromLayout(size, r.Layout)
	if err != nil {
		return err
	}
	for i, t := range r.Turns {
		if _, err := g.Flip(t.First); err != nil {
			return fmt.Errorf("turn %d, first flip %d: %w", i+1, t.First, err)
		}
		f, err := g.Flip(t.Second)
		if err != nil {
			return fmt.Errorf("turn %d, second flip %d: %w", i+1, t.Second, err)
		}
		if f.Match != t.Match {
			return fmt.Errorf("turn %d says match=%v, the rules say %v", i+1, t.Match, f.Match)
		}
	}
	if !g.Over() {
		return fmt.Errorf("the game stops before every pair is found")
	}
	if r.Vision != nil {
		for _, id := range r.Layout {
			if r.Vision.Captions[id] == "" {
				return fmt.Errorf("vision has no caption for a card on the board")
			}
		}
	}
	return nil
}

// Encode checks a replay and writes it as indented JSON. A replay that
// fails the check is never written.
func Encode(r Replay) ([]byte, error) {
	if err := Check(r); err != nil {
		return nil, fmt.Errorf("not writing replay %s: %w", r.ID(), err)
	}
	b, err := json.MarshalIndent(r, "", "  ")
	if err != nil {
		return nil, err
	}
	return append(b, '\n'), nil
}

// Decode reads a replay and checks it.
func Decode(data []byte) (Replay, error) {
	var r Replay
	if err := json.Unmarshal(data, &r); err != nil {
		return Replay{}, err
	}
	if err := Check(r); err != nil {
		return Replay{}, fmt.Errorf("replay %s: %w", r.ID(), err)
	}
	return r, nil
}
