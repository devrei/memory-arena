// Command play runs one game with a bot and prints the replay as JSON, or
// writes it into a folder with -out.
//
//	go run ./cmd/play -cards 30 -seed 7 -player memory
//	go run ./cmd/play -cards 30 -seed 1 -player memory -out ../replays
//
// The replay is checked against the rules before it is written.
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"memory-arena/bots"
	"memory-arena/deck"
	"memory-arena/game"
	"memory-arena/replay"
)

func main() {
	cards := flag.Int("cards", 30, "board size: 30, 50 or 100")
	seed := flag.Uint64("seed", 1, "seed for the deck, the layout and the bot")
	who := flag.String("player", "memory", "random or memory")
	keyPath := flag.String("key", "../assets/images/images.json", "the answer key")
	out := flag.String("out", "", "folder to write the replay into (default: print it)")
	flag.Parse()

	if err := run(*cards, *seed, *who, *keyPath, *out); err != nil {
		fmt.Fprintln(os.Stderr, "play:", err)
		os.Exit(1)
	}
}

// run deals the board for this seed, lets one bot play it to the end, and
// writes the replay. The deck, layout and bot each use their own stream of
// the seed, so every player on a seed gets the same board.
func run(cards int, seed uint64, who, keyPath, out string) error {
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
	ids := make([]game.ImageID, len(images))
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

	r := replay.Replay{
		Format:     replay.Format,
		Player:     replay.Player{Kind: replay.Bot, Name: p.Name()},
		RecordedAt: time.Now().Format(time.DateOnly),
		Seed:       seed,
		Size:       size,
		Layout:     g.Layout(),
		Turns:      turns,
	}
	b, err := replay.Encode(r)
	if err != nil {
		return err
	}
	if out == "" {
		_, err = os.Stdout.Write(b)
		return err
	}
	path := filepath.Join(out, r.ID()+".json")
	if err := os.WriteFile(path, b, 0o644); err != nil {
		return err
	}
	fmt.Fprintf(os.Stderr, "wrote %s (%d turns)\n", path, len(turns))
	return nil
}
