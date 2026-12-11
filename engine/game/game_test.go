package game_test

import (
	"errors"
	"slices"
	"testing"

	"memory-arena/game"
	"memory-arena/internal/keyfile"
)

// deal starts a game on the real deck.
func deal(t *testing.T, cards int, seed uint64) *game.Game {
	t.Helper()
	size, err := game.SizeFor(cards)
	if err != nil {
		t.Fatal(err)
	}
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

func TestSizesAreFullGrids(t *testing.T) {
	for _, s := range game.Sizes {
		if s.Cols*s.Rows != s.Cards || s.Cards%2 != 0 {
			t.Errorf("%+v is not a full grid of pairs", s)
		}
	}
	if _, err := game.SizeFor(40); err == nil {
		t.Error("40 cards: want an error")
	}
}

func TestPositionsReadLikeABook(t *testing.T) {
	s, _ := game.SizeFor(30) // 6 across, 5 down
	cases := []struct{ pos, row, col int }{{1, 1, 1}, {6, 1, 6}, {7, 2, 1}, {30, 5, 6}}
	for _, c := range cases {
		if s.Row(c.pos) != c.row || s.Col(c.pos) != c.col {
			t.Errorf("position %d: row %d col %d, want row %d col %d", c.pos, s.Row(c.pos), s.Col(c.pos), c.row, c.col)
		}
	}
}

func TestEveryImageIsDealtTwice(t *testing.T) {
	for _, s := range game.Sizes {
		g := deal(t, s.Cards, 5)
		count := map[game.ImageID]int{}
		for _, id := range g.Layout() {
			count[id]++
		}
		if len(count) != s.Pairs() {
			t.Errorf("%d cards: %d different images, want %d", s.Cards, len(count), s.Pairs())
		}
		for id, n := range count {
			if n != 2 {
				t.Errorf("%d cards: %s dealt %d times", s.Cards, id, n)
			}
		}
	}
}

func TestDealIsRepeatable(t *testing.T) {
	if !slices.Equal(deal(t, 30, 9).Layout(), deal(t, 30, 9).Layout()) {
		t.Error("the same seed gave different layouts")
	}
	if slices.Equal(deal(t, 30, 9).Layout(), deal(t, 30, 10).Layout()) {
		t.Error("two seeds gave the same layout")
	}
}

// pairOf finds the other card showing the same image as pos.
func pairOf(g *game.Game, pos int) int {
	layout := g.Layout()
	for i, id := range layout {
		if i+1 != pos && id == layout[pos-1] {
			return i + 1
		}
	}
	return 0
}

// missOf finds a card that does not match pos.
func missOf(g *game.Game, pos int) int {
	layout := g.Layout()
	for i, id := range layout {
		if id != layout[pos-1] {
			return i + 1
		}
	}
	return 0
}

func TestAMatchLeavesTheBoard(t *testing.T) {
	g := deal(t, 30, 1)
	other := pairOf(g, 1)
	if f, err := g.Flip(1); err != nil || f.TurnOver {
		t.Fatalf("first flip: %+v %v", f, err)
	}
	f, err := g.Flip(other)
	if err != nil || !f.TurnOver || !f.Match {
		t.Fatalf("second flip: %+v %v", f, err)
	}
	if slices.Contains(g.OnBoard(), 1) || slices.Contains(g.OnBoard(), other) {
		t.Error("a found pair is still on the board")
	}
	if _, err := g.Flip(1); !errors.Is(err, game.ErrAlreadyFound) {
		t.Errorf("flipping a found card: %v, want ErrAlreadyFound", err)
	}
}

func TestAMissGoesBackFaceDown(t *testing.T) {
	g := deal(t, 30, 1)
	miss := missOf(g, 1)
	g.Flip(1)
	f, err := g.Flip(miss)
	if err != nil || !f.TurnOver || f.Match {
		t.Fatalf("second flip: %+v %v", f, err)
	}
	if len(g.OnBoard()) != 30 || g.FirstFlip() != 0 {
		t.Error("a miss changed the board")
	}
	if got := g.Turns(); len(got) != 1 || got[0] != (game.Turn{First: 1, Second: miss}) {
		t.Errorf("turns: %+v", got)
	}
}

func TestRefusedFlipsChangeNothing(t *testing.T) {
	g := deal(t, 30, 1)
	for _, pos := range []int{0, 31, -4} {
		if _, err := g.Flip(pos); !errors.Is(err, game.ErrOffBoard) {
			t.Errorf("flip %d: %v, want ErrOffBoard", pos, err)
		}
	}
	g.Flip(4)
	if _, err := g.Flip(4); !errors.Is(err, game.ErrSameCard) {
		t.Errorf("same card twice: %v, want ErrSameCard", err)
	}
	if g.FirstFlip() != 4 || len(g.Turns()) != 0 {
		t.Error("a refused flip changed the turn")
	}
}

func TestTheGameEnds(t *testing.T) {
	g := deal(t, 30, 2)
	for !g.Over() {
		a := g.OnBoard()[0]
		g.Flip(a)
		g.Flip(pairOf(g, a))
	}
	if len(g.Turns()) != 15 {
		t.Errorf("%d turns, want 15", len(g.Turns()))
	}
	if _, err := g.Flip(1); !errors.Is(err, game.ErrGameOver) {
		t.Errorf("flip after the end: %v, want ErrGameOver", err)
	}
}

func TestFromLayoutRefusesABadBoard(t *testing.T) {
	g := deal(t, 30, 1)
	layout := g.Layout()
	layout[0] = layout[pairOf(g, 2)-1] // now one image three times, another once
	if _, err := game.FromLayout(g.Size(), layout); err == nil {
		t.Error("want an error for an image dealt three times")
	}
}
