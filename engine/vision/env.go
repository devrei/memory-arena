// Package vision sends one card's pixels to Roboflow and reads back what it
// saw: a caption (words) and a CLIP embedding (numbers). It never sends an
// image id, a file name or anything from the answer key: pixels only.
//
// Every call is charged against a credit limit kept in a ledger on disk, so
// a run can never spend more than the owner allowed.
package vision

import (
	"bufio"
	"fmt"
	"os"
	"strconv"
	"strings"
)

// Config is what the vision step needs from .env.
type Config struct {
	APIKey      string // never printed or logged
	Workspace   string
	CreditLimit float64 // most credits ever to spend, across runs
	PerImage    float64 // credits each image costs for the per-image models (CLIP)
}

// ReadEnv parses a .env file: KEY=value lines, # comments, blank lines.
// Values are taken as written, without quotes or expansion.
func ReadEnv(path string) (map[string]string, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	out := map[string]string{}
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		out[strings.TrimSpace(k)] = strings.TrimSpace(v)
	}
	return out, sc.Err()
}

// LoadConfig reads .env and checks that every setting a call needs is there.
// Errors name the missing setting, never its value.
func LoadConfig(path string) (Config, error) {
	env, err := ReadEnv(path)
	if err != nil {
		return Config{}, fmt.Errorf("reading %s: %w", path, err)
	}
	c := Config{APIKey: env["ROBOFLOW_API_KEY"], Workspace: env["ROBOFLOW_WORKSPACE"]}
	if c.APIKey == "" {
		return Config{}, fmt.Errorf("ROBOFLOW_API_KEY is empty in %s", path)
	}
	if c.CreditLimit, err = positive(env, "ROBOFLOW_CREDIT_LIMIT"); err != nil {
		return Config{}, err
	}
	if c.PerImage, err = positive(env, "ROBOFLOW_CREDITS_PER_IMAGE"); err != nil {
		return Config{}, err
	}
	return c, nil
}

func positive(env map[string]string, key string) (float64, error) {
	v := env[key]
	if v == "" {
		return 0, fmt.Errorf("%s is empty: no call is made without it", key)
	}
	n, err := strconv.ParseFloat(v, 64)
	if err != nil || n <= 0 {
		return 0, fmt.Errorf("%s must be a number above 0", key)
	}
	return n, nil
}
