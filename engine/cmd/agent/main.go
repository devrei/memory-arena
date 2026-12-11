// Command agent has a language model in Ollama play one game, and saves the
// replay and a log of every reply.
//
//	go run ./cmd/agent -cards 30 -seed 1 -model gpt-oss:20b
//
// The model is told vision's captions, read from the newest saved run in
// data/vision (made by cmd/vision -all). In Classic mode the same picture
// always gets the same answer, so a saved answer is what a live call would
// say, and a game costs no credits.
//
// Results go to data/agent-runs/<time>-<replay id>/: replay.json (checked
// against the rules before it is written) and log.json (the model's raw
// replies, reasoning and timing). A game that stops early keeps its log.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"memory-arena/agent"
	"memory-arena/deck"
	"memory-arena/game"
	"memory-arena/replay"
	"memory-arena/table"
	"memory-arena/vision"
)

// Log is everything about one game that is not in the replay.
type Log struct {
	Model   string       `json:"model"`
	Think   any          `json:"think"`
	Context int          `json:"context"`
	Vision  string       `json:"vision"` // the saved run the captions came from
	Started string       `json:"started"`
	Result  string       `json:"result"` // "finished", or why it stopped
	Stats   agent.Stats  `json:"stats"`
	Steps   []agent.Step `json:"steps"`
}

func main() {
	cards := flag.Int("cards", 30, "board size: 30, 50 or 100")
	seed := flag.Uint64("seed", 1, "seed for the deck and the layout (the same as the bots' games)")
	model := flag.String("model", "gpt-oss:20b", "Ollama model")
	think := flag.String("think", "medium", `reasoning effort: low, medium, high; or "on", "off", or "" for the model's default`)
	ctxTokens := flag.Int("ctx", 32768, "context window in tokens")
	ollama := flag.String("ollama", "http://localhost:11434", "Ollama server")
	keyPath := flag.String("key", "../assets/images/images.json", "the answer key (read here, never sent)")
	visionDir := flag.String("vision", "../data/vision", "folder of saved vision runs")
	out := flag.String("out", "../data/agent-runs", "folder for results")
	maxTurns := flag.Int("max-turns", 0, "give up after this many turns (default: 5 × the number of cards)")
	flag.Parse()

	if *maxTurns == 0 {
		*maxTurns = 5 * *cards
	}
	a := &agent.Agent{
		Client: agent.NewOllama(*ollama), Model: *model, Think: thinkSetting(*think),
		Context: *ctxTokens, Seed: int(*seed), Patience: 5, MaxTurns: *maxTurns, Timeout: 5 * time.Minute,
	}
	if err := run(a, *cards, *seed, *keyPath, *visionDir, *out); err != nil {
		fmt.Fprintln(os.Stderr, "agent:", err)
		os.Exit(1)
	}
}

// thinkSetting turns the -think flag into what Ollama expects: nothing
// (the model's default), true or false, or an effort level as text.
func thinkSetting(s string) any {
	switch s {
	case "":
		return nil
	case "on":
		return true
	case "off":
		return false
	}
	return s
}

// run plays one game: it deals the same board the bots got for this seed,
// gives the model the saved captions, lets it play, then saves the replay
// and the log. The log is kept even when the game breaks off, so a failure
// can be studied.
func run(a *agent.Agent, cards int, seed uint64, keyPath, visionDir, out string) error {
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
	var ids []game.ImageID
	for _, im := range key.Images {
		ids = append(ids, im.ID)
	}
	vr, vpath, err := vision.LatestRun(visionDir, ids)
	if err != nil {
		return err
	}
	captions, err := vr.Captions(ids)
	if err != nil {
		return err
	}
	tb, err := table.Deal(key, size, seed, table.Vision{Models: vr.Models, RecordedAt: vr.RecordedAt, Captions: captions})
	if err != nil {
		return err
	}

	started := time.Now()
	fmt.Fprintf(os.Stderr, "%s plays %d cards, seed %d (vision: %s)\n", a.Model, cards, seed, filepath.Base(vpath))
	steps, stats, playErr := a.Play(context.Background(), tb)
	lg := Log{
		Model: a.Model, Think: a.Think, Context: a.Context, Vision: filepath.Base(vpath),
		Started: started.Format(time.RFC3339), Result: "finished", Stats: stats, Steps: steps,
	}
	if playErr != nil {
		lg.Result = playErr.Error()
	}

	r := tb.Replay(replay.Player{Kind: replay.Agent, Name: a.Model, Via: replay.ViaOllama}, started.Format(time.DateOnly))
	dir, saveErr := table.Save(out, started, r, lg, playErr == nil)
	fmt.Fprintf(os.Stderr, "%d turns, %d flips, %d refused, %d unreadable calls, %d loose calls played, %d text-only replies, %s waiting; most context used %d of %d tokens\n",
		tb.Turns(), stats.Flips, stats.Refused, stats.BadCalls, stats.LooseCalls, stats.TextReplies, time.Duration(stats.WaitMs)*time.Millisecond, stats.MaxPrompt, a.Context)
	if playErr != nil {
		if dir != "" {
			fmt.Fprintln(os.Stderr, "log kept in", dir)
		}
		return playErr
	}
	if saveErr != nil {
		return saveErr
	}
	fmt.Fprintln(os.Stderr, "wrote", dir)
	return nil
}
