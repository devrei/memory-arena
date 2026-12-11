// Package bots holds the two players that need no AI. They mark the two ends
// of the scale every AI agent is measured on:
//
//   - Random flips any two cards and remembers nothing: the floor.
//   - Memory remembers every card it has seen, and sees each one truly: the
//     best a player can do without peeking.
package bots

import (
	"math/rand/v2"

	"memory-arena/game"
)

// Player chooses cards. Before each flip it gets the board as a player sees
// it; after each flip it is told what the card showed.
type Player interface {
	Name() string
	Choose(v View) int
	Saw(pos int, image game.ImageID)
}

// View is the board as any player may see it: which cards are still in
// play, and which card is face up this turn. Never the layout.
type View struct {
	Size    game.Size
	OnBoard []int // positions still in play, in order
	First   int   // card flipped first this turn, or 0
}

// ViewOf builds what a player may see of a game.
func ViewOf(g *game.Game) View {
	return View{Size: g.Size(), OnBoard: g.OnBoard(), First: g.FirstFlip()}
}

// Random picks any card still in play, other than the one already face up.
type Random struct{ rng *rand.Rand }

// NewRandom makes a random player. Stream 3 keeps its choices apart from
// the deck draw and the board shuffle on the same seed.
func NewRandom(seed uint64) *Random { return &Random{rng: rand.New(rand.NewPCG(seed, 3))} }

func (r *Random) Name() string { return "random" }

func (r *Random) Saw(int, game.ImageID) {} // it remembers nothing

func (r *Random) Choose(v View) int {
	options := without(v.OnBoard, v.First)
	return options[r.rng.IntN(len(options))]
}

// Memory never forgets and never misreads a card. Its plan each turn:
//
//  1. If it knows where both cards of a pair are, flip them.
//  2. Otherwise flip a card it has never seen.
//  3. If that card's match is one it has seen, flip the match.
//  4. Otherwise flip another card it has never seen, and hope.
//
// Which unseen card it picks is random (by seed), as a person's would be.
type Memory struct {
	rng  *rand.Rand
	seen map[int]game.ImageID // position -> image, for cards still in play
}

// NewMemory makes a perfect-memory player. Stream 4 keeps its choices apart
// from the other uses of the same seed.
func NewMemory(seed uint64) *Memory {
	return &Memory{rng: rand.New(rand.NewPCG(seed, 4)), seen: map[int]game.ImageID{}}
}

func (m *Memory) Name() string { return "perfect-memory" }

func (m *Memory) Saw(pos int, image game.ImageID) { m.seen[pos] = image }

func (m *Memory) Choose(v View) int {
	// Forget cards that have left the board: their pair was found.
	inPlay := map[int]bool{}
	for _, p := range v.OnBoard {
		inPlay[p] = true
	}
	for p := range m.seen {
		if !inPlay[p] {
			delete(m.seen, p)
		}
	}

	if v.First == 0 {
		if a, _, ok := m.knownPair(v.OnBoard); ok {
			return a
		}
		return m.unseen(v.OnBoard, 0)
	}

	// Second flip: is the first card's match a card already seen?
	want := m.seen[v.First]
	for _, p := range v.OnBoard {
		if p != v.First && m.seen[p] == want {
			return p
		}
	}
	return m.unseen(v.OnBoard, v.First)
}

// knownPair finds two seen cards that show the same image, lowest first.
func (m *Memory) knownPair(onBoard []int) (int, int, bool) {
	at := map[game.ImageID]int{}
	for _, p := range onBoard {
		img, ok := m.seen[p]
		if !ok {
			continue
		}
		if q, ok := at[img]; ok {
			return q, p, true
		}
		at[img] = p
	}
	return 0, 0, false
}

// unseen picks a card never flipped. There is always one when this is
// called: if every card in play had been seen, a pair would be known.
func (m *Memory) unseen(onBoard []int, skip int) int {
	var options []int
	for _, p := range onBoard {
		if _, ok := m.seen[p]; !ok && p != skip {
			options = append(options, p)
		}
	}
	return options[m.rng.IntN(len(options))]
}

func without(list []int, skip int) []int {
	out := make([]int, 0, len(list))
	for _, p := range list {
		if p != skip {
			out = append(out, p)
		}
	}
	return out
}
