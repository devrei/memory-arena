package deck_test

import (
	"slices"
	"testing"

	"memory-arena/game"
	"memory-arena/internal/keyfile"
)

func TestDrawKeepsTheMix(t *testing.T) {
	k := keyfile.Load(t)
	// pairs on the board -> look-alike images expected among them
	cases := map[int]int{15: 6, 25: 10, 50: 18}
	for pairs, wantLookAlike := range cases {
		for seed := uint64(1); seed <= 20; seed++ {
			images, err := k.Draw(pairs, seed)
			if err != nil {
				t.Fatal(err)
			}
			if len(images) != pairs {
				t.Fatalf("%d pairs, seed %d: got %d images", pairs, seed, len(images))
			}
			groups := map[string]int{}
			lookAlike := 0
			for _, im := range images {
				groups[im.Group]++
				if k.LookAlike(im.ID) {
					lookAlike++
				}
			}
			if lookAlike != wantLookAlike {
				t.Errorf("%d pairs, seed %d: %d look-alike images, want %d", pairs, seed, lookAlike, wantLookAlike)
			}
			// A look-alike group goes in whole or not at all.
			for _, im := range images {
				if k.LookAlike(im.ID) && groups[im.Group] != 2 {
					t.Errorf("%d pairs, seed %d: group %s is split", pairs, seed, im.Group)
				}
			}
		}
	}
}

func TestDrawIsRepeatable(t *testing.T) {
	k := keyfile.Load(t)
	ids := func(seed uint64) []game.ImageID {
		images, err := k.Draw(15, seed)
		if err != nil {
			t.Fatal(err)
		}
		var out []game.ImageID
		for _, im := range images {
			out = append(out, im.ID)
		}
		return out
	}
	if !slices.Equal(ids(3), ids(3)) {
		t.Error("the same seed gave different decks")
	}
	if slices.Equal(ids(3), ids(4)) {
		t.Error("two seeds gave the same deck")
	}
}

func TestDrawRefusesImpossibleSizes(t *testing.T) {
	k := keyfile.Load(t)
	for _, pairs := range []int{0, -1, len(k.Images) + 1} {
		if _, err := k.Draw(pairs, 1); err == nil {
			t.Errorf("%d pairs: want an error", pairs)
		}
	}
}
