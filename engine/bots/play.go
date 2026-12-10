package bots

import (
	"fmt"

	"memory-arena/game"
)

// Play runs a whole game with one player and returns its turns. The bots
// here never break a rule, so a refused flip is a bug and stops the game.
// (An AI player will instead be told why and asked again.)
func Play(g *game.Game, p Player) ([]game.Turn, error) {
	for !g.Over() {
		pos := p.Choose(ViewOf(g))
		f, err := g.Flip(pos)
		if err != nil {
			return nil, fmt.Errorf("%s flipped %d: %w", p.Name(), pos, err)
		}
		p.Saw(f.Pos, f.Image)
	}
	return g.Turns(), nil
}
