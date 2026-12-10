// Command play runs one game with a bot and prints the record as JSON.
//
//	go run ./cmd/play -cards 30 -seed 7 -player memory
//
// The record holds the full layout, so a replay never depends on how the
// random numbers were made.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"

	"memory-arena/bots"
	"memory-arena/deck"
	"memory-arena/game"
)

// Record is one finished game.
type Record struct {
	Player string      `json:"player"`
	Seed   uint64      `json:"seed"`
	Size   game.Size   `json:"size"`
	Layout []string    `json:"layout"` // image id at each position, from 1
	Turns  []game.Turn `json:"turns"`
}

func main() {
	cards := flag.Int("cards", 30, "board size: 30, 50 or 100")
	seed := flag.Uint64("seed", 1, "seed for the deck, the layout and the bot")
	who := flag.String("player", "memory", "random or memory")
	keyPath := flag.String("key", "../assets/images/images.json", "the answer key")
	flag.Parse()

	if err := run(*cards, *seed, *who, *keyPath); err != nil {
		fmt.Fprintln(os.Stderr, "play:", err)
		os.Exit(1)
	}
}

func run(cards int, seed uint64, who, keyPath string) error {
	size, err := game.SizeFor(cards)
	if err != nil {
		return err
	}
	data, err := os.ReadFile(keyPath)
	if err != nil {
		return err
	}
	key, err := deck.Parse(data)
	if err != nil {
		return err
	}
	images, err := key.Draw(size.Pairs(), seed)
	if err != nil {
		return err
	}
	ids := make([]string, len(images))
	for i, im := range images {
		ids[i] = im.ID
	}
	g, err := game.New(size, ids, seed)
	if err != nil {
		return err
	}

	var p bots.Player
	switch who {
	case "random":
		p = bots.NewRandom(seed)
	case "memory":
		p = bots.NewMemory(seed)
	default:
		return fmt.Errorf("unknown player %q: choose random or memory", who)
	}
	turns, err := bots.Play(g, p)
	if err != nil {
		return err
	}

	out := json.NewEncoder(os.Stdout)
	out.SetIndent("", "  ")
	return out.Encode(Record{Player: p.Name(), Seed: seed, Size: size, Layout: g.Layout(), Turns: turns})
}
