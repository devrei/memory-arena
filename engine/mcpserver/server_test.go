package mcpserver

import (
	"context"
	"strings"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"memory-arena/game"
	"memory-arena/internal/keyfile"
	"memory-arena/replay"
	"memory-arena/table"
)

// connect starts the server and a client joined by an in-memory pipe: the
// same messages an MCP client sends over stdio, without a process. The
// answer key's descriptions stand in for vision's captions.
func connect(t *testing.T, saved *[]replay.Replay) *mcp.ClientSession {
	t.Helper()
	k := keyfile.Load(t)
	v := table.Vision{Models: "test", RecordedAt: "test", Captions: map[game.ImageID]string{}}
	for _, im := range k.Images {
		v.Captions[im.ID] = im.Description
	}
	deal := func(size game.Size, seed uint64) (*table.Table, error) { return table.Deal(k, size, seed, v) }
	save := func(r replay.Replay, _ Log, finished bool) (string, error) {
		if finished {
			if err := replay.Check(r); err != nil {
				t.Errorf("saved replay fails the check: %v", err)
			}
			*saved = append(*saved, r)
		}
		return "test", nil
	}
	ctx := context.Background()
	st, ct := mcp.NewInMemoryTransports()
	if _, err := New(deal, save).Connect(ctx, st, nil); err != nil {
		t.Fatal(err)
	}
	cs, err := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "0"}, nil).Connect(ctx, ct, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { cs.Close() })
	return cs
}

func call(t *testing.T, cs *mcp.ClientSession, name string, args map[string]any) (string, bool) {
	t.Helper()
	res, err := cs.CallTool(context.Background(), &mcp.CallToolParams{Name: name, Arguments: args})
	if err != nil {
		t.Fatalf("%s: %v", name, err)
	}
	var b strings.Builder
	for _, c := range res.Content {
		if tc, ok := c.(*mcp.TextContent); ok {
			b.WriteString(tc.Text)
		}
	}
	return b.String(), res.IsError
}

func TestAGameOverMCPIsSavedWhenItEnds(t *testing.T) {
	var saved []replay.Replay
	cs := connect(t, &saved)
	if _, bad := call(t, cs, "flip", map[string]any{"position": 1}); !bad {
		t.Error("a flip before new_game should be refused")
	}
	out, bad := call(t, cs, "new_game", map[string]any{"cards": 30, "seed": 1, "player": "test player"})
	if bad || !strings.Contains(out, "30 cards, seed 1") {
		t.Fatalf("new_game: %q", out)
	}
	if _, bad := call(t, cs, "flip", map[string]any{"position": 31}); !bad {
		t.Error("flip 31 on a 30-card board should be refused")
	}

	// Play the game through by trying pairs of cards in order, skipping
	// cards already found: slow but sure, and blind to the layout.
	gone := map[int]bool{}
	for a := 1; a <= 30; a++ {
		for b := a + 1; b <= 30 && !gone[a]; b++ {
			if gone[b] {
				continue
			}
			if out, bad := call(t, cs, "flip", map[string]any{"position": a}); bad {
				t.Fatalf("flip %d: %s", a, out)
			}
			out, bad := call(t, cs, "flip", map[string]any{"position": b})
			if bad {
				t.Fatalf("flip %d: %s", b, out)
			}
			if strings.Contains(out, "A pair!") {
				gone[a], gone[b] = true, true
			}
		}
	}
	if len(saved) != 1 {
		t.Fatalf("%d games saved, want 1", len(saved))
	}
	if p := saved[0].Player; p.Kind != replay.Agent || p.Name != "test player" || p.Via != replay.ViaMCP {
		t.Errorf("player %+v", p)
	}
	if board, _ := call(t, cs, "board", nil); !strings.Contains(board, "The game is over") {
		t.Errorf("board after the end: %q", board)
	}
}
