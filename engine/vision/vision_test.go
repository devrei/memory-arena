package vision_test

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"memory-arena/internal/keyfile"
	"memory-arena/vision"
)

// The rule that matters most: a request holds the workflow and the pixels,
// and nothing that could name the picture.
func TestARequestCarriesPixelsOnly(t *testing.T) {
	k := keyfile.Load(t)
	for _, im := range k.Images {
		pixels, err := os.ReadFile(filepath.Join("..", "..", "assets", "images", string(im.ID)+".webp"))
		if err != nil {
			t.Fatal(err)
		}
		body, err := vision.Request("test-key", pixels)
		if err != nil {
			t.Fatal(err)
		}
		var req struct {
			APIKey        string          `json:"api_key"`
			Specification json.RawMessage `json:"specification"`
			Inputs        map[string]struct {
				Type  string `json:"type"`
				Value string `json:"value"`
			} `json:"inputs"`
		}
		var fields map[string]json.RawMessage
		if err := json.Unmarshal(body, &fields); err != nil {
			t.Fatal(err)
		}
		if len(fields) != 3 {
			t.Fatalf("%s: request has %d fields, want api_key, specification and inputs", im.ID, len(fields))
		}
		if err := json.Unmarshal(body, &req); err != nil {
			t.Fatal(err)
		}
		if len(req.Inputs) != 1 || req.Inputs["image"].Type != "base64" {
			t.Fatalf("%s: inputs should be one base64 image", im.ID)
		}
		sent, err := base64.StdEncoding.DecodeString(req.Inputs["image"].Value)
		if err != nil || !bytes.Equal(sent, pixels) {
			t.Fatalf("%s: the image sent is not exactly the file's pixels", im.ID)
		}
		// Everything but the pixels, checked for anything from the answer key.
		rest := strings.ToLower(string(req.Specification))
		for _, word := range []string{string(im.ID), im.Label, im.Group, im.Description, ".webp", ".png"} {
			if word != "" && strings.Contains(rest, strings.ToLower(word)) {
				t.Errorf("%s: the workflow sent mentions %q", im.ID, word)
			}
		}
	}
}

func TestTheTemplateNeedsAKeyBeforeAnyCall(t *testing.T) {
	_, err := vision.LoadConfig(filepath.Join("..", "..", ".env.example"))
	if err == nil || !strings.Contains(err.Error(), "ROBOFLOW_API_KEY") {
		t.Errorf("want an error naming ROBOFLOW_API_KEY, got %v", err)
	}
	env, err := vision.ReadEnv(filepath.Join("..", "..", ".env.example"))
	if err != nil {
		t.Fatal(err)
	}
	if env["ROBOFLOW_CREDIT_LIMIT"] != "2" {
		t.Errorf("template credit limit is %q, want 2", env["ROBOFLOW_CREDIT_LIMIT"])
	}
}

// CLIP's price per image (0.125 credits per 1,000) and a 60-second cap.
const clipPerImage = 0.000125

func TestTheLedgerStopsBeforeTheLimit(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ledger.json")
	l, err := vision.OpenLedger(path)
	if err != nil {
		t.Fatal(err)
	}
	worst := vision.Worst(clipPerImage, 60*time.Second) // 0.120125
	if err := l.Allow(worst, 2); err != nil {
		t.Fatalf("an empty ledger refused a call: %v", err)
	}
	if err := l.Record(vision.Charge{What: "first", Seconds: 940, Credits: vision.Cost(clipPerImage, 940*time.Second)}); err != nil {
		t.Fatal(err)
	}
	// 1.880125 spent: one more worst-case call would reach 2.00025.
	if err := l.Allow(worst, 2); !errors.Is(err, vision.ErrOverLimit) {
		t.Errorf("want ErrOverLimit near the limit, got %v", err)
	}
	// The ledger is on disk: a new run sees the same spending.
	again, err := vision.OpenLedger(path)
	if err != nil {
		t.Fatal(err)
	}
	if again.Spent != l.Spent || len(again.Charges) != 1 {
		t.Errorf("reopened ledger: spent %v with %d charges", again.Spent, len(again.Charges))
	}
}

func TestCostNeverUndercountsTheCaptionStep(t *testing.T) {
	took := 1500 * time.Millisecond
	// Florence-2 runs inside the request, so at most `took` seconds of it.
	if got, floor := vision.Cost(clipPerImage, took), clipPerImage+took.Seconds()/500; got < floor {
		t.Errorf("cost %v is below %v", got, floor)
	}
}
