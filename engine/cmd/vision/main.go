// Command vision puts card images through the Roboflow workflow (a CLIP
// embedding and a Florence-2 caption) and saves what it saw.
//
//	go run ./cmd/vision -image n9s79      # one image
//	go run ./cmd/vision -all              # every image in the deck
//
// Only pixels are sent. The image id is used here, on this machine, to name
// the file to read and to label the result; it never leaves.
//
// Every call is charged to the ledger in data/ first, and the run stops
// before any call that could pass ROBOFLOW_CREDIT_LIMIT.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"memory-arena/deck"
	"memory-arena/game"
	"memory-arena/vision"
)

func main() {
	envPath := flag.String("env", "../.env", "settings file with the Roboflow key")
	ledgerPath := flag.String("ledger", "../data/roboflow-ledger.json", "credit ledger")
	keyPath := flag.String("key", "../assets/images/images.json", "the answer key (read here, never sent)")
	imagesDir := flag.String("images", "../assets/images", "folder of the card images")
	outDir := flag.String("out", "../data/vision", "folder for the results")
	one := flag.String("image", "", "run a single image by id")
	all := flag.Bool("all", false, "run every image in the deck")
	flag.Parse()

	if err := run(*envPath, *ledgerPath, *keyPath, *imagesDir, *outDir, *one, *all); err != nil {
		fmt.Fprintln(os.Stderr, "vision:", err)
		os.Exit(1)
	}
}

// run sends one image, or every image, through the workflow, one at a time.
// If a call fails (or the credit cap would be passed), what was seen so far
// is saved before it stops, so no paid result is lost.
func run(envPath, ledgerPath, keyPath, imagesDir, outDir, one string, all bool) error {
	if (one == "") == !all {
		return fmt.Errorf("choose -image <id> or -all")
	}
	cfg, err := vision.LoadConfig(envPath)
	if err != nil {
		return err
	}
	ledger, err := vision.OpenLedger(ledgerPath)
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
		if all || im.ID == game.ImageID(one) {
			ids = append(ids, im.ID)
		}
	}
	if len(ids) == 0 {
		return fmt.Errorf("image %q is not in the deck", one)
	}

	client := vision.NewClient(cfg, ledger)
	out := vision.Run{
		RecordedAt: time.Now().Format(time.DateOnly),
		Models:     "roboflow serverless · CLIP ViT-B-32 + Florence-2 base, detailed caption",
	}
	for i, id := range ids {
		pixels, err := os.ReadFile(filepath.Join(imagesDir, string(id)+".webp"))
		if err != nil {
			return err
		}
		// Only the pixels are sent. The id is written as plain text into the
		// local credit ledger, to say which image a charge was for; it never
		// leaves this machine.
		seen, err := client.Describe(pixels, string(id))
		if err != nil {
			// Keep what was seen so far, then stop.
			_ = save(outDir, out)
			return fmt.Errorf("image %d of %d: %w", i+1, len(ids), err)
		}
		out.Results = append(out.Results, vision.Result{Image: id, Seen: seen})
		fmt.Fprintf(os.Stderr, "%2d/%d %s: %s\n", i+1, len(ids), id, seen.Caption)
	}
	if err := save(outDir, out); err != nil {
		return err
	}
	fmt.Fprintf(os.Stderr, "ledger: %.4f of %.4f credits counted as spent\n", ledger.Spent, cfg.CreditLimit)
	return nil
}

// save writes a run to a new file named by the time, so earlier runs are
// never overwritten. An empty run writes nothing.
func save(dir string, r vision.Run) error {
	if len(r.Results) == 0 {
		return nil
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	b, err := json.MarshalIndent(r, "", "  ")
	if err != nil {
		return err
	}
	path := filepath.Join(dir, time.Now().Format("2006-01-02T150405")+".json")
	fmt.Fprintln(os.Stderr, "saved", path)
	return os.WriteFile(path, append(b, '\n'), 0o644)
}
