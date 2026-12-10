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

	"memory-arena/game"
)

// Format is bumped whenever the file layout changes.
const Format = 1

// Player says who played. Kind is "bot" for the players with no AI.
type Player struct {
	Kind string `json:"kind"`
	Name string `json:"name"`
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
}

// ID names the file: who played, on which board, with which seed.
func (r Replay) ID() string {
	return fmt.Sprintf("%s-%d-seed%d", r.Player.Name, r.Size.Cards, r.Seed)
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
