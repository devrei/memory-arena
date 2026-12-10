// Package keyfile finds the real answer key for tests. Tests use the real
// key, never a made-up one, so they check the deck people will see.
package keyfile

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"

	"memory-arena/deck"
)

// Load reads assets/images/images.json from the repo.
func Load(t *testing.T) deck.Key {
	t.Helper()
	_, here, _, _ := runtime.Caller(0)
	path := filepath.Join(filepath.Dir(here), "..", "..", "..", "assets", "images", "images.json")
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	k, err := deck.Parse(data)
	if err != nil {
		t.Fatal(err)
	}
	return k
}
