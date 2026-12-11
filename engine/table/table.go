// Package table seats an AI player at a game. The player sees the board as
// a person at the table would, and learns a card only by flipping it: what
// it is told is vision's caption of the picture, never the image id, its
// file name or the answer key.
//
// Every AI player uses this package, so they all play the same game: the
// local agent (cmd/agent, through Ollama) and any MCP client (cmd/mcp).
package table

import (
	"errors"
	"fmt"
	"strings"

	"memory-arena/deck"
	"memory-arena/game"
	"memory-arena/replay"
)

// Rules is told to every AI player before its first flip.
const Rules = `Memory game. The cards lie face down in a grid, numbered from 1 at the top left, left to right, then top to bottom. Every picture is on exactly two cards.
A turn is two flips. If the two cards show the same picture, they are a pair: they stay found and leave the board. If not, both are turned face down again.
You never see the pictures: a vision model looks at each card you flip and tells you what it shows. You learn a card only by flipping it, and nothing is shown again later, so remember what you are told.
Find every pair in as few turns as possible. Flip one card at a time with the flip tool.`

// FlipTool describes the one action there is. Its description and schema
// are shared by every way of playing (Ollama function calling, MCP).
var FlipTool = struct {
	Name, Description string
	Parameters        map[string]any
}{
	Name:        "flip",
	Description: "Turn over one face-down card and hear what the vision model says it shows. The second flip of a turn ends the turn.",
	Parameters: map[string]any{
		"type":     "object",
		"required": []string{"position"},
		"properties": map[string]any{
			"position": map[string]any{"type": "integer", "minimum": 1, "description": "the card's number on the board"},
		},
	},
}

// Vision says where the captions came from, for the replay.
type Vision struct {
	Models     string
	RecordedAt string
	Captions   map[game.ImageID]string // image id -> caption
}

// Table is one game with an AI player.
type Table struct {
	g      *game.Game
	seed   uint64
	vision Vision
}

// Deal draws the deck for the seed and lays out the board, as the bots'
// games are dealt, so an AI game and a bot game on the same seed and board
// size have the same cards in the same places.
func Deal(key deck.Key, size game.Size, seed uint64, v Vision) (*Table, error) {
	images, err := key.Draw(size.Pairs(), seed)
	if err != nil {
		return nil, err
	}
	ids := make([]game.ImageID, len(images))
	for i, im := range images {
		ids[i] = im.ID
		if v.Captions[im.ID] == "" {
			return nil, fmt.Errorf("vision has no caption for one of the images")
		}
	}
	g, err := game.New(size, ids, seed)
	if err != nil {
		return nil, err
	}
	return &Table{g: g, seed: seed, vision: v}, nil
}

// Over says whether every pair is found.
func (t *Table) Over() bool { return t.g.Over() }

// Turns is how many turns have been played.
func (t *Table) Turns() int { return len(t.g.Turns()) }

// Size is the board.
func (t *Table) Size() game.Size { return t.g.Size() }

// found counts the pairs taken off the board: two cards leave per pair.
func (t *Table) found() int { return t.g.Size().Pairs() - len(t.g.OnBoard())/2 }

// Board draws the board as text: the numbers of cards still in play, a dot
// where a pair has been found, and the card face up this turn, if any.
func (t *Table) Board() string {
	s := t.g.Size()
	var b strings.Builder
	fmt.Fprintf(&b, "%d cards in %d rows of %d. Pairs found: %d of %d. Turns played: %d.\n",
		s.Cards, s.Rows, s.Cols, t.found(), s.Pairs(), t.Turns())
	in := map[int]bool{}
	for _, p := range t.g.OnBoard() {
		in[p] = true
	}
	width := len(fmt.Sprint(s.Cards))
	for pos := 1; pos <= s.Cards; pos++ {
		cell := fmt.Sprint(pos)
		if !in[pos] {
			cell = "."
		}
		fmt.Fprintf(&b, "%*s", width, cell)
		if s.Col(pos) == s.Cols {
			b.WriteByte('\n')
		} else {
			b.WriteByte(' ')
		}
	}
	b.WriteString("(. = a found pair, gone from the board)\n")
	switch first := t.g.FirstFlip(); {
	case t.Over():
		fmt.Fprintf(&b, "The game is over: every pair found in %d turns.", t.Turns())
	case first != 0:
		fmt.Fprintf(&b, "Card %d is face up: %s\nFlip a second card.", first, t.caption(first))
	default:
		b.WriteString("Flip the first card of a turn.")
	}
	return b.String()
}

// Flip turns over a card and says what the player learns: the caption, and
// on the second flip, whether the two were a pair. A refused flip changes
// nothing and returns an error worded for the player.
func (t *Table) Flip(pos int) (string, error) {
	first := t.g.FirstFlip()
	f, err := t.g.Flip(pos)
	if err != nil {
		return "", refusal(pos, err)
	}
	s := t.g.Size()
	text := fmt.Sprintf("Card %d (row %d, column %d) shows: %s", pos, s.Row(pos), s.Col(pos), t.vision.Captions[f.Image])
	switch {
	case !f.TurnOver:
		return text + "\nNow flip a second card.", nil
	case t.Over():
		return fmt.Sprintf("%s\nA pair! Every pair is found, in %d turns. The game is over.", text, t.Turns()), nil
	case f.Match:
		return fmt.Sprintf("%s\nA pair! Cards %d and %d are found. %d of %d pairs found. Flip the first card of the next turn.",
			text, first, pos, t.found(), s.Pairs()), nil
	default:
		return fmt.Sprintf("%s\nNot a pair: cards %d and %d are turned face down again. Flip the first card of the next turn.",
			text, first, pos), nil
	}
}

// caption is what vision said about the card at pos: all the player is
// told about it. It looks up the picture by its id, which stays here and
// never reaches the player.
func (t *Table) caption(pos int) string {
	return t.vision.Captions[t.g.Layout()[pos-1]]
}

// refusal turns the game's rule errors into words a player can act on,
// naming the card, so it can choose again.
func refusal(pos int, err error) error {
	switch {
	case errors.Is(err, game.ErrOffBoard):
		return fmt.Errorf("there is no card %d on this board", pos)
	case errors.Is(err, game.ErrAlreadyFound):
		return fmt.Errorf("card %d is part of a pair already found; it is no longer on the board", pos)
	case errors.Is(err, game.ErrSameCard):
		return fmt.Errorf("card %d is already face up this turn; flip a different card", pos)
	case errors.Is(err, game.ErrGameOver):
		return fmt.Errorf("the game is over")
	}
	return err
}

// Replay is the finished game, with the captions the player was told. It is
// checked against the rules when it is encoded.
func (t *Table) Replay(player replay.Player, recordedAt string) replay.Replay {
	layout := t.g.Layout()
	captions := map[game.ImageID]string{}
	for _, id := range layout {
		captions[id] = t.vision.Captions[id]
	}
	return replay.Replay{
		Format:     replay.Format,
		Player:     player,
		RecordedAt: recordedAt,
		Seed:       t.seed,
		Size:       t.g.Size(),
		Layout:     layout,
		Turns:      t.g.Turns(),
		Vision:     &replay.Vision{Models: t.vision.Models, RecordedAt: t.vision.RecordedAt, Captions: captions},
	}
}
