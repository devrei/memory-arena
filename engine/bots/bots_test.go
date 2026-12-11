package bots_test

import (
	"testing"

	"memory-arena/bots"
	"memory-arena/game"
	"memory-arena/internal/keyfile"
)

func deal(t *testing.T, size game.Size, seed uint64) *game.Game {
	t.Helper()
	images, err := keyfile.Load(t).Draw(size.Pairs(), seed)
	if err != nil {
		t.Fatal(err)
	}
	var ids []game.ImageID
	for _, im := range images {
		ids = append(ids, im.ID)
	}
	g, err := game.New(size, ids, seed)
	if err != nil {
		t.Fatal(err)
	}
	return g
}

func TestBothBotsFinishEveryBoard(t *testing.T) {
	for _, s := range game.Sizes {
		for seed := uint64(1); seed <= 10; seed++ {
			for _, p := range []bots.Player{bots.NewRandom(seed), bots.NewMemory(seed)} {
				turns, err := bots.Play(deal(t, s, seed), p)
				if err != nil {
					t.Fatalf("%d cards, seed %d, %s: %v", s.Cards, seed, p.Name(), err)
				}
				if len(turns) < s.Pairs() {
					t.Errorf("%d cards, seed %d, %s: %d turns is too few", s.Cards, seed, p.Name(), len(turns))
				}
			}
		}
	}
}

// Perfect memory never wastes a flip: a turn that misses shows two cards it
// had never seen, and it never needs more than one turn per card.
func TestMemoryNeverWastesAFlip(t *testing.T) {
	for _, s := range game.Sizes {
		for seed := uint64(1); seed <= 10; seed++ {
			turns, err := bots.Play(deal(t, s, seed), bots.NewMemory(seed))
			if err != nil {
				t.Fatal(err)
			}
			seen := map[int]bool{}
			for i, tn := range turns {
				if !tn.Match && (seen[tn.First] || seen[tn.Second]) {
					t.Errorf("%d cards, seed %d, turn %d: a miss on a card already seen", s.Cards, seed, i+1)
				}
				seen[tn.First], seen[tn.Second] = true, true
			}
			if len(turns) > s.Cards {
				t.Errorf("%d cards, seed %d: %d turns, more than one per card", s.Cards, seed, len(turns))
			}
		}
	}
}

func TestAGameIsRepeatable(t *testing.T) {
	s := game.Sizes[0]
	a, _ := bots.Play(deal(t, s, 6), bots.NewRandom(6))
	b, _ := bots.Play(deal(t, s, 6), bots.NewRandom(6))
	if len(a) != len(b) {
		t.Fatal("the same seed played two different games")
	}
	for i := range a {
		if a[i] != b[i] {
			t.Fatalf("turn %d differs", i+1)
		}
	}
}
