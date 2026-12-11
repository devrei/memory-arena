// Package mcpserver offers the memory game over MCP (the Model Context
// Protocol), so an MCP client such as Claude Code can play it.
//
// The flip tool is the very one the local agent gets through Ollama: the
// same description, schema and table (package table). Only the transport
// differs.
package mcpserver

import (
	"context"
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"strings"
	"sync"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"memory-arena/game"
	"memory-arena/replay"
	"memory-arena/table"
)

// Instructions are sent to the client when it connects.
const Instructions = `Play a memory game: find the pairs among face-down cards.
Call new_game to deal (30, 50 or 100 cards), then flip cards one at a time. You never see the
pictures: a vision model describes each card you flip, and nothing is shown again later, so
remember what you are told. board shows which cards are still in play. Games are saved when
they finish.`

// Dealer lays out a new game.
type Dealer func(size game.Size, seed uint64) (*table.Table, error)

// Saver keeps a game, finished or not, and returns where it went.
type Saver func(r replay.Replay, log Log, finished bool) (string, error)

// Log is what the server saw of the player: when each flip came, and any
// refused. How the player thought is not visible over MCP.
type Log struct {
	Player  string `json:"player"` // as the player named itself
	Client  string `json:"client"` // the MCP client's own name for itself
	Started string `json:"started"`
	Flips   []Flip `json:"flips"`
}

// Flip is one flip call.
type Flip struct {
	Ms       int64  `json:"ms"` // since the call before
	Position int    `json:"position"`
	Refused  string `json:"refused,omitempty"`
}

// Server holds the one game in progress.
type Server struct {
	mu      sync.Mutex
	deal    Dealer
	save    Saver
	tb      *table.Table
	log     *Log
	started time.Time
	last    time.Time
}

// New returns an MCP server that deals with deal and keeps games with save
// (nil: games are not kept).
func New(deal Dealer, save Saver) *mcp.Server {
	s := &Server{deal: deal, save: save}
	srv := mcp.NewServer(&mcp.Implementation{Name: "memory-arena", Title: "Memory Arena", Version: "0.1.0"},
		&mcp.ServerOptions{Instructions: Instructions})
	srv.AddTool(&mcp.Tool{
		Name:        "new_game",
		Description: "Deal a new game, replacing any game in progress. Returns the rules and the board.",
		InputSchema: map[string]any{"type": "object", "properties": map[string]any{
			"cards":  map[string]any{"type": "integer", "enum": []int{30, 50, 100}, "description": "board size; 30 if left out"},
			"seed":   map[string]any{"type": "integer", "minimum": 0, "description": "deal number; the same seed deals the same board as the bots' games. Leave out for a random deal."},
			"player": map[string]any{"type": "string", "description": "your name for the game record, ideally your model, e.g. \"Claude Opus 5.5\""},
		}},
	}, s.newGame)
	srv.AddTool(&mcp.Tool{
		Name:        "board",
		Description: "The board as anyone at the table sees it: which cards are still in play, how many pairs are found, and the card face up this turn, if any.",
		InputSchema: map[string]any{"type": "object", "properties": map[string]any{}},
		Annotations: &mcp.ToolAnnotations{ReadOnlyHint: true},
	}, s.board)
	srv.AddTool(&mcp.Tool{
		Name:        table.FlipTool.Name,
		Description: table.FlipTool.Description,
		InputSchema: table.FlipTool.Parameters,
	}, s.flip)
	return srv
}

// text is a normal tool answer: plain text the player reads.
func text(format string, args ...any) *mcp.CallToolResult {
	return &mcp.CallToolResult{Content: []mcp.Content{&mcp.TextContent{Text: fmt.Sprintf(format, args...)}}}
}

// refuse is a tool error: shown to the player so it can try again, not a
// protocol failure.
func refuse(format string, args ...any) *mcp.CallToolResult {
	r := text(format, args...)
	r.IsError = true
	return r
}

// newGame deals a fresh board and answers with the rules and the board.
// Cards default to 30; with no seed it picks one at random, so a player
// cannot ask for a deal it has seen before unless it names the seed. A game
// still in progress is saved as unfinished first. The player's name and the
// MCP client's name go into the log, as reported, unchecked.
func (s *Server) newGame(_ context.Context, req *mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	var in struct {
		Cards  int     `json:"cards"`
		Seed   *uint64 `json:"seed"`
		Player string  `json:"player"`
	}
	if len(req.Params.Arguments) > 0 {
		if err := json.Unmarshal(req.Params.Arguments, &in); err != nil {
			return refuse("cards must be 30, 50 or 100, and seed a whole number"), nil
		}
	}
	if in.Cards == 0 {
		in.Cards = 30
	}
	size, err := game.SizeFor(in.Cards)
	if err != nil {
		return refuse("%s", err), nil
	}
	seed := rand.Uint64N(1 << 32)
	if in.Seed != nil {
		seed = *in.Seed
	}
	tb, err := s.deal(size, seed)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	s.mu.Lock()
	defer s.mu.Unlock()
	note := s.keepUnfinished()
	s.tb, s.started, s.last = tb, now, now
	s.log = &Log{Player: playerName(in.Player), Client: clientName(req.Session), Started: now.Format(time.RFC3339), Flips: []Flip{}}
	return text("%sNew game: %d cards, seed %d.\n\n%s\n\nThe board:\n%s", note, size.Cards, seed, table.Rules, tb.Board()), nil
}

// keepUnfinished saves the log of a game left before its end, so a game
// given up still counts. The caller holds the lock.
func (s *Server) keepUnfinished() string {
	if s.tb == nil || s.tb.Over() || s.save == nil || len(s.log.Flips) == 0 {
		return ""
	}
	dir, err := s.save(s.tb.Replay(replay.Player{Kind: replay.Agent, Name: s.log.Player, Via: replay.ViaMCP}, s.started.Format(time.DateOnly)), *s.log, false)
	if err != nil {
		return "The unfinished game's log was not saved: " + err.Error() + "\n\n"
	}
	return "The unfinished game's log was kept in " + dir + ".\n\n"
}

// board shows which cards are still in play and how the game stands. It
// never shows pictures or captions: the player has to remember those.
func (s *Server) board(context.Context, *mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.tb == nil {
		return refuse("No game yet: call new_game first."), nil
	}
	return text("%s", s.tb.Board()), nil
}

// flip turns one card. Every call is logged with the time since the last
// one, refused or not. A refused flip (off the board, already found, the
// card already face up) is a tool error the player can recover from; it
// does not use up a turn. When the last pair is found, the game is saved.
func (s *Server) flip(_ context.Context, req *mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.tb == nil {
		return refuse("No game yet: call new_game first."), nil
	}
	var in struct {
		Position int `json:"position"`
	}
	if err := json.Unmarshal(req.Params.Arguments, &in); err != nil {
		return refuse(`flip needs a position, such as {"position": 7}`), nil
	}
	now := time.Now()
	f := Flip{Ms: now.Sub(s.last).Milliseconds(), Position: in.Position}
	s.last = now
	out, err := s.tb.Flip(in.Position)
	if err != nil {
		f.Refused = err.Error()
	}
	s.log.Flips = append(s.log.Flips, f)
	if err != nil {
		return refuse("Refused: %s", err), nil
	}
	if s.tb.Over() && s.save != nil {
		dir, err := s.save(s.tb.Replay(replay.Player{Kind: replay.Agent, Name: s.log.Player, Via: replay.ViaMCP}, s.started.Format(time.DateOnly)), *s.log, true)
		if err != nil {
			return text("%s\nNot saved: %s", out, err), nil
		}
		out += "\nSaved in " + dir + "."
	}
	return text("%s", out), nil
}

// playerName is the name the player gave, kept short. It is self-reported:
// nothing checks which model is really playing.
func playerName(said string) string {
	said = strings.TrimSpace(said)
	if said == "" {
		said = "unnamed"
	}
	if r := []rune(said); len(r) > 40 {
		said = string(r[:40])
	}
	return said
}

// clientName is the name the MCP client gave itself when it connected
// ("claude-code", for example). Like the player's name, it is not checked.
func clientName(ss *mcp.ServerSession) string {
	if ss != nil {
		if p := ss.InitializeParams(); p != nil && p.ClientInfo != nil {
			return p.ClientInfo.Name
		}
	}
	return "unknown"
}
