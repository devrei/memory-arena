package vision

import (
	"bytes"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// The workflow runs inside each request, so it lives here in the repo and
// needs no setup in the Roboflow account: a CLIP embedding and a Florence-2
// caption of the same image.
//
//go:embed workflow.json
var workflowJSON []byte

// Endpoint runs a workflow sent with the request.
const Endpoint = "https://serverless.roboflow.com/workflows/run"

// Timeout is the longest one call may take. It also sets the most one call
// can be charged (see Worst).
const Timeout = 60 * time.Second

// Seen is what vision made of one image.
type Seen struct {
	Caption   string    `json:"caption"`
	Embedding []float64 `json:"embedding"`
}

// Client calls Roboflow and charges every call to the ledger.
type Client struct {
	cfg    Config
	ledger *Ledger
	http   *http.Client
}

func NewClient(cfg Config, ledger *Ledger) *Client {
	return &Client{cfg: cfg, ledger: ledger, http: &http.Client{Timeout: Timeout}}
}

// Request builds the body for one image. Only the pixels go in: the caller
// passes image bytes, never a name, so nothing else can leak.
func Request(apiKey string, pixels []byte) ([]byte, error) {
	var spec map[string]any
	if err := json.Unmarshal(workflowJSON, &spec); err != nil {
		return nil, fmt.Errorf("workflow.json: %w", err)
	}
	return json.Marshal(map[string]any{
		"api_key":       apiKey,
		"specification": spec,
		"inputs": map[string]any{
			"image": map[string]string{"type": "base64", "value": base64.StdEncoding.EncodeToString(pixels)},
		},
	})
}

// Describe sends one image's pixels and returns what vision saw. what names
// the image in the local ledger only; it is never sent.
func (c *Client) Describe(pixels []byte, what string) (Seen, error) {
	if err := c.ledger.Allow(Worst(c.cfg.PerImage, Timeout), c.cfg.CreditLimit); err != nil {
		return Seen{}, err
	}
	body, err := Request(c.cfg.APIKey, pixels)
	if err != nil {
		return Seen{}, err
	}

	start := time.Now()
	resp, err := c.http.Post(Endpoint, "application/json", bytes.NewReader(body))
	took := time.Since(start)
	// Charge every call that left this machine, even a failed one: Roboflow
	// may have billed it.
	if rerr := c.ledger.Record(Charge{
		At: start.UTC().Format(time.RFC3339), What: what,
		Seconds: took.Seconds(), Credits: Cost(c.cfg.PerImage, took),
	}); rerr != nil {
		return Seen{}, fmt.Errorf("saving the ledger: %w", rerr)
	}
	if err != nil {
		return Seen{}, redact(err, c.cfg.APIKey)
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return Seen{}, err
	}
	if resp.StatusCode != http.StatusOK {
		return Seen{}, fmt.Errorf("roboflow answered %s: %s", resp.Status, strings.ReplaceAll(string(raw), c.cfg.APIKey, "[key]"))
	}
	return parse(raw)
}

// parse reads the workflow's answer: one output per image, holding the
// embedding and Florence-2's raw output. The raw output is JSON text: a
// quoted string ("In this image..."), or an object keyed by the task, such
// as {"<DETAILED_CAPTION>": "..."}; both are unwrapped to the plain words.
func parse(raw []byte) (Seen, error) {
	var r struct {
		Outputs []struct {
			Embedding []float64 `json:"embedding"`
			Caption   string    `json:"caption"`
		} `json:"outputs"`
	}
	if err := json.Unmarshal(raw, &r); err != nil {
		return Seen{}, fmt.Errorf("reading roboflow's answer: %w", err)
	}
	if len(r.Outputs) != 1 {
		return Seen{}, fmt.Errorf("roboflow returned %d outputs for one image", len(r.Outputs))
	}
	out := r.Outputs[0]
	caption := out.Caption
	var text string
	var byTask map[string]string
	switch {
	case json.Unmarshal([]byte(caption), &text) == nil:
		caption = text
	case json.Unmarshal([]byte(caption), &byTask) == nil && len(byTask) == 1:
		for _, t := range byTask {
			caption = t
		}
	}
	if caption == "" || len(out.Embedding) == 0 {
		return Seen{}, fmt.Errorf("roboflow's answer had no caption or no embedding")
	}
	return Seen{Caption: strings.TrimSpace(caption), Embedding: out.Embedding}, nil
}

// redact keeps the key out of error messages, which may be printed.
func redact(err error, key string) error {
	return fmt.Errorf("%s", strings.ReplaceAll(err.Error(), key, "[key]"))
}
