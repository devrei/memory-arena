// Package deck reads the answer key and picks which images go into a game.
//
// The answer key (assets/images/images.json) says what each image shows. It
// is for people and for scoring afterwards: nothing in it may ever be sent to
// a vision model. This package only reads it.
package deck

import (
	"encoding/json"
	"fmt"
	"math"
	"math/rand/v2"
	"sort"

	"memory-arena/game"
)

// Image is one entry of the answer key.
type Image struct {
	ID          game.ImageID `json:"id"`
	Theme       string       `json:"theme"`
	Group       string       `json:"group"`
	Label       string       `json:"label"`
	Description string       `json:"description"`
}

// Key is the whole answer key. Retired images are not in the deck, so they
// are not read here.
type Key struct {
	Images []Image `json:"images"`
}

// Parse reads the answer key from the bytes of images.json. It takes bytes,
// not a file name, so the same code can run in the browser, where there are
// no files.
func Parse(data []byte) (Key, error) {
	var k Key
	if err := json.Unmarshal(data, &k); err != nil {
		return Key{}, fmt.Errorf("reading the answer key: %w", err)
	}
	if len(k.Images) == 0 {
		return Key{}, fmt.Errorf("the answer key has no images")
	}
	seen := map[game.ImageID]bool{}
	for _, im := range k.Images {
		if im.ID == "" || im.Group == "" {
			return Key{}, fmt.Errorf("an image in the answer key has no id or group")
		}
		if seen[im.ID] {
			return Key{}, fmt.Errorf("image %q is in the answer key twice", im.ID)
		}
		seen[im.ID] = true
	}
	return k, nil
}

// LookAlike says whether an image shares its group with another image in
// the key (a golden retriever and a labrador, say). Those are the pairs
// vision is most likely to mix up, so results are reported apart for them.
func (k Key) LookAlike(id game.ImageID) bool {
	var group string
	for _, im := range k.Images {
		if im.ID == id {
			group = im.Group
		}
	}
	n := 0
	for _, im := range k.Images {
		if im.Group == group {
			n++
		}
	}
	return n > 1
}

// Draw picks the images for a game of the given number of pairs.
//
// Smaller boards (15 or 25 pairs) keep the same mix as the full deck: about
// the same share of look-alike images, and a look-alike group always goes in
// whole, so a labrador never appears without the golden retriever it can be
// confused with. The same seed always gives the same images.
//
// The images come back in answer-key order, which keeps the result easy to
// read; where they sit on the board is decided later, by the game.
func (k Key) Draw(pairs int, seed uint64) ([]Image, error) {
	if pairs < 1 || pairs > len(k.Images) {
		return nil, fmt.Errorf("a game needs 1 to %d pairs, not %d", len(k.Images), pairs)
	}

	// Sort the groups into look-alike groups and single images.
	order := []string{}
	members := map[string][]int{} // group -> indexes into k.Images
	for i, im := range k.Images {
		if _, ok := members[im.Group]; !ok {
			order = append(order, im.Group)
		}
		members[im.Group] = append(members[im.Group], i)
	}
	var lookAlike, single []string
	lookAlikeImages := 0
	for _, g := range order {
		if len(members[g]) > 1 {
			lookAlike = append(lookAlike, g)
			lookAlikeImages += len(members[g])
		} else {
			single = append(single, g)
		}
	}

	// Every look-alike group in the key holds two images. The count below
	// relies on that, so a bigger group is refused rather than miscounted.
	for _, g := range lookAlike {
		if len(members[g]) != 2 {
			return nil, fmt.Errorf("look-alike group %q has %d images; Draw expects 2", g, len(members[g]))
		}
	}

	// How many look-alike groups to take, so their share of the deck stays
	// about what it is in the full key: 9 of 50 pairs gives 3 of 15 and 5
	// of 25 (4.5 rounds up).
	share := float64(lookAlikeImages) / float64(len(k.Images))
	take := min(int(math.Round(float64(pairs)*share/2)), len(lookAlike), pairs/2)
	if pairs-2*take > len(single) {
		return nil, fmt.Errorf("not enough different images for %d pairs", pairs)
	}

	// The second number picks a separate stream of random numbers, so the
	// deck draw and the board shuffle never share one.
	rng := rand.New(rand.NewPCG(seed, 1))
	rng.Shuffle(len(lookAlike), func(i, j int) { lookAlike[i], lookAlike[j] = lookAlike[j], lookAlike[i] })
	rng.Shuffle(len(single), func(i, j int) { single[i], single[j] = single[j], single[i] })

	var picked []int
	for _, g := range lookAlike[:take] {
		picked = append(picked, members[g]...)
	}
	for _, g := range single[:pairs-2*take] {
		picked = append(picked, members[g]...)
	}
	sort.Ints(picked)

	out := make([]Image, len(picked))
	for i, idx := range picked {
		out[i] = k.Images[idx]
	}
	return out, nil
}
