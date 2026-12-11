// Command mcp serves the memory game over MCP on stdin and stdout, so an MCP
// client such as Claude Code can play it. From the engine/ folder:
//
//	go build -o bin/memory-mcp ./cmd/mcp
//	claude mcp add memory-arena -- "$PWD/bin/memory-mcp"
//
// then ask Claude to play a game. The cards are described with the newest
// saved vision run in data/vision, and games are saved to data/agent-runs,
// both found from the program's own location, since the client may start
// it from any folder.
package main

import (
	"context"
	"flag"
	"log"
	"os"
	"path/filepath"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"memory-arena/deck"
	"memory-arena/game"
	"memory-arena/mcpserver"
	"memory-arena/replay"
	"memory-arena/table"
	"memory-arena/vision"
)

func main() {
	root := repoRoot()
	keyPath := flag.String("key", filepath.Join(root, "assets", "images", "images.json"), "the answer key (read here, never sent)")
	visionDir := flag.String("vision", filepath.Join(root, "data", "vision"), "folder of saved vision runs")
	out := flag.String("out", filepath.Join(root, "data", "agent-runs"), `folder for finished games; "" keeps none`)
	flag.Parse()
	// stdout carries the protocol, so anything for people goes to stderr.
	log.SetOutput(os.Stderr)

	data, err := os.ReadFile(*keyPath)
	if err != nil {
		log.Fatal(err)
	}
	key, err := deck.Parse(data)
	if err != nil {
		log.Fatal(err)
	}
	var ids []game.ImageID
	for _, im := range key.Images {
		ids = append(ids, im.ID)
	}
	vr, _, err := vision.LatestRun(*visionDir, ids)
	if err != nil {
		log.Fatal(err)
	}
	captions, err := vr.Captions(ids)
	if err != nil {
		log.Fatal(err)
	}
	v := table.Vision{Models: vr.Models, RecordedAt: vr.RecordedAt, Captions: captions}
	deal := func(size game.Size, seed uint64) (*table.Table, error) { return table.Deal(key, size, seed, v) }

	var save mcpserver.Saver
	if *out != "" {
		save = func(r replay.Replay, lg mcpserver.Log, finished bool) (string, error) {
			started, _ := time.Parse(time.RFC3339, lg.Started)
			return table.Save(*out, started, r, lg, finished)
		}
	}
	if err := mcpserver.New(deal, save).Run(context.Background(), &mcp.StdioTransport{}); err != nil {
		log.Fatal(err)
	}
}

// repoRoot is two folders above the bin/ folder holding this program
// (engine/bin/memory-mcp). Under go run the program lives in a temporary
// folder, so pass the paths as flags there.
func repoRoot() string {
	exe, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Join(filepath.Dir(exe), "..", "..")
}
