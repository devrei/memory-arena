package table

import (
	"strings"
	"testing"

	"memory-arena/deck"
	"memory-arena/game"
	"memory-arena/internal/keyfile"
	"memory-arena/replay"
)

// The tests stand the answer key's own descriptions in for vision's
// captions: real text from the repo, and enough to check that whatever
// vision says is what the player hears.
func deal(t *testing.T, cards int, seed uint64) (*Table, deck.Key) {
	t.Helper()
	k := keyfile.Load(t)
	v := Vision{Models: "test: the answer key's descriptions", RecordedAt: "test", Captions: map[game.ImageID]string{}}
	for _, im := range k.Images {
		v.Captions[im.ID] = im.Description
	}
	size, err := game.SizeFor(cards)
	if err != nil {
		t.Fatal(err)
	}
	tb, err := Deal(k, size, seed, v)
	if err != nil {
		t.Fatal(err)
	}
	return tb, k
}

// A player is never told an image id, which is also the file name.
func TestThePlayerNeverHearsAnImageID(t *testing.T) {
	tb, k := deal(t, 30, 1)
	layout := tb.g.Layout()
	var said []string
	// Play perfectly, from the layout, to visit every message a game has:
	// a miss first, then every pair.
	if _, err := tb.Flip(1); err != nil {
		t.Fatal(err)
	}
	miss := 2
	for layout[miss-1] == layout[0] {
		miss++
	}
	out, err := tb.Flip(miss)
	if err != nil {
		t.Fatal(err)
	}
	said = append(said, out, tb.Board())
	if !strings.Contains(out, "Not a pair") {
		t.Errorf("a miss should say so: %q", out)
	}
	done := map[int]bool{}
	for a := 1; a <= 30; a++ {
		if done[a] {
			continue
		}
		for b := a + 1; b <= 30; b++ {
			if layout[a-1] != layout[b-1] {
				continue
			}
			for _, p := range []int{a, b} {
				out, err := tb.Flip(p)
				if err != nil {
					t.Fatal(err)
				}
				said = append(said, out, tb.Board())
			}
			done[a], done[b] = true, true
		}
	}
	if !tb.Over() || tb.Turns() != 16 {
		t.Fatalf("over=%v after %d turns, want over after 16", tb.Over(), tb.Turns())
	}
	for _, s := range said {
		for _, im := range k.Images {
			if strings.Contains(s, string(im.ID)) {
				t.Fatalf("image id %s reached the player in %q", im.ID, s)
			}
		}
	}
	if _, err := replay.Encode(tb.Replay(replay.Player{Kind: replay.Agent, Name: "test", Via: replay.ViaMCP}, "test")); err != nil {
		t.Fatal(err)
	}
}

func TestEachCaptionIsTheCardsOwn(t *testing.T) {
	tb, k := deal(t, 30, 2)
	want := map[game.ImageID]string{}
	for _, im := range k.Images {
		want[im.ID] = im.Description
	}
	out, err := tb.Flip(7)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(out, want[tb.g.Layout()[6]]) || !strings.HasPrefix(out, "Card 7 (row 2, column 1)") {
		t.Errorf("flip 7 said %q", out)
	}
	if !strings.Contains(tb.Board(), "Card 7 is face up") {
		t.Errorf("the board should show the face-up card:\n%s", tb.Board())
	}
}

func TestRefusedFlipsChangeNothing(t *testing.T) {
	tb, _ := deal(t, 30, 3)
	if _, err := tb.Flip(31); err == nil || !strings.Contains(err.Error(), "no card 31") {
		t.Errorf("flip 31: %v", err)
	}
	if _, err := tb.Flip(5); err != nil {
		t.Fatal(err)
	}
	before := tb.Board()
	if _, err := tb.Flip(5); err == nil || !strings.Contains(err.Error(), "already face up") {
		t.Errorf("flip 5 twice: %v", err)
	}
	if tb.Board() != before {
		t.Error("a refused flip changed the board")
	}
}
