// Package game holds the rules of the memory game and the hidden layout of
// the cards. It is the only part of the project that knows where each image
// is. A player learns an image only by flipping its card.
package game

import (
	"errors"
	"fmt"
	"math/rand/v2"
)

// ImageID names one picture: a short random code such as "n9s79", which is
// also its file name. It says nothing about the picture, on purpose. It
// has its own type so it cannot be mixed up with other text, such as a
// caption or a label: turning one into the other takes a written
// conversion, easy to spot when checking that an id never reaches a
// vision model.
type ImageID string

// Size is a board: how many cards, laid out in a grid like the traditional
// table game. Positions are numbered from 1, left to right, then top to
// bottom, so position 1 is the top-left card.
type Size struct {
	Cards int `json:"cards"`
	Cols  int `json:"cols"`
	Rows  int `json:"rows"`
}

// Pairs is the number of pairs on the board.
func (s Size) Pairs() int { return s.Cards / 2 }

// Sizes are the boards on offer, smallest first. A game starts small so a
// person can follow every flip, then grows.
var Sizes = []Size{
	{Cards: 30, Cols: 6, Rows: 5},
	{Cards: 50, Cols: 10, Rows: 5},
	{Cards: 100, Cols: 10, Rows: 10},
}

// SizeFor finds the board with the given number of cards.
func SizeFor(cards int) (Size, error) {
	for _, s := range Sizes {
		if s.Cards == cards {
			return s, nil
		}
	}
	return Size{}, fmt.Errorf("there is no board of %d cards: choose 30, 50 or 100", cards)
}

// Row and Col give a position's place in the grid, both counted from 1.
func (s Size) Row(pos int) int { return (pos-1)/s.Cols + 1 }
func (s Size) Col(pos int) int { return (pos-1)%s.Cols + 1 }

// Reasons a flip is refused. A player that breaks a rule is told why and
// may try again; the game does not change.
var (
	ErrOffBoard     = errors.New("there is no card at that position")
	ErrAlreadyFound = errors.New("that card's pair has already been found")
	ErrSameCard     = errors.New("that card is already face up this turn")
	ErrGameOver     = errors.New("the game is over")
)

// Turn is one finished turn: two flips, and whether they matched.
type Turn struct {
	First  int  `json:"first"`
	Second int  `json:"second"`
	Match  bool `json:"match"`
}

// Flip is what a player learns from flipping one card.
type Flip struct {
	Pos   int     `json:"pos"`
	Image ImageID `json:"image"` // image id: for the engine and the scorer, never for a vision model
	// Set on the second flip of a turn, when the turn is over.
	TurnOver bool `json:"turnOver"`
	Match    bool `json:"match"`
}

// Game is one game in progress.
type Game struct {
	size   Size
	layout []ImageID // layout[pos-1] is the image id at pos
	found  []bool    // found[pos-1] is true once that card's pair is found
	first  int       // first card flipped this turn, or 0
	turns  []Turn
	left   int // pairs not yet found
}

// New deals a game: every image twice, shuffled by the seed. The same seed
// and images always give the same layout.
func New(size Size, images []ImageID, seed uint64) (*Game, error) {
	if len(images) != size.Pairs() {
		return nil, fmt.Errorf("a %d-card board needs %d images, got %d", size.Cards, size.Pairs(), len(images))
	}
	seen := map[ImageID]bool{}
	layout := make([]ImageID, 0, size.Cards)
	for _, id := range images {
		if seen[id] {
			return nil, fmt.Errorf("image %q was given twice", id)
		}
		seen[id] = true
		layout = append(layout, id, id)
	}
	// Stream 2: apart from the deck draw (stream 1) on the same seed.
	rng := rand.New(rand.NewPCG(seed, 2))
	rng.Shuffle(len(layout), func(i, j int) { layout[i], layout[j] = layout[j], layout[i] })
	return FromLayout(size, layout)
}

// FromLayout sets up a game with a known layout, as a replay does. Each
// image must appear exactly twice.
func FromLayout(size Size, layout []ImageID) (*Game, error) {
	if len(layout) != size.Cards {
		return nil, fmt.Errorf("a %d-card board needs %d cards, got %d", size.Cards, size.Cards, len(layout))
	}
	count := map[ImageID]int{}
	for _, id := range layout {
		count[id]++
	}
	for id, n := range count {
		if n != 2 {
			return nil, fmt.Errorf("image %q is on the board %d times; each image must be there twice", id, n)
		}
	}
	return &Game{
		size:   size,
		layout: append([]ImageID(nil), layout...),
		found:  make([]bool, size.Cards),
		left:   size.Pairs(),
	}, nil
}

// Flip turns over the card at pos. The first flip of a turn shows a card;
// the second shows another and ends the turn. If the two match, both stay
// found; if not, both go face down again.
func (g *Game) Flip(pos int) (Flip, error) {
	switch {
	case g.left == 0:
		return Flip{}, ErrGameOver
	case pos < 1 || pos > g.size.Cards:
		return Flip{}, ErrOffBoard
	case g.found[pos-1]:
		return Flip{}, ErrAlreadyFound
	case pos == g.first:
		return Flip{}, ErrSameCard
	}

	f := Flip{Pos: pos, Image: g.layout[pos-1]}
	if g.first == 0 {
		g.first = pos
		return f, nil
	}

	f.TurnOver = true
	f.Match = g.layout[g.first-1] == g.layout[pos-1]
	if f.Match {
		g.found[g.first-1] = true
		g.found[pos-1] = true
		g.left--
	}
	g.turns = append(g.turns, Turn{First: g.first, Second: pos, Match: f.Match})
	g.first = 0
	return f, nil
}

// Size is the board this game is played on.
func (g *Game) Size() Size { return g.size }

// FirstFlip is the card flipped first this turn, or 0 at the start of a turn.
func (g *Game) FirstFlip() int { return g.first }

// OnBoard lists the positions whose pair has not been found yet.
func (g *Game) OnBoard() []int {
	var out []int
	for i, f := range g.found {
		if !f {
			out = append(out, i+1)
		}
	}
	return out
}

// Over says whether every pair has been found.
func (g *Game) Over() bool { return g.left == 0 }

// Turns is every finished turn so far.
func (g *Game) Turns() []Turn { return append([]Turn(nil), g.turns...) }

// Layout is the whole hidden layout. Only the scorer and the replay writer
// may read it, never a player.
func (g *Game) Layout() []ImageID { return append([]ImageID(nil), g.layout...) }
