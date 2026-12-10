package vision

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"time"
)

// SecondRate is what Roboflow charges for steps billed by run time, such as
// the Florence-2 caption: 500 seconds per credit.
const SecondRate = 1.0 / 500

// ErrOverLimit stops a call that could take spending past the limit.
var ErrOverLimit = errors.New("this call could pass the credit limit, so it was not made")

// Charge is one call in the ledger.
type Charge struct {
	At      string  `json:"at"`      // when, RFC 3339
	What    string  `json:"what"`    // which image, for the owner's own records
	Seconds float64 `json:"seconds"` // how long the request took
	Credits float64 `json:"credits"` // what it was counted as
}

// Ledger counts the credits spent, across runs, in a file on disk. Roboflow's
// own bill is the real figure; this is a deliberate overestimate of it, so
// the limit holds even if a guess is off.
type Ledger struct {
	path    string
	Spent   float64  `json:"spent"`
	Charges []Charge `json:"charges"`
}

// OpenLedger reads the ledger, or starts an empty one if there is none.
func OpenLedger(path string) (*Ledger, error) {
	l := &Ledger{path: path}
	b, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return l, nil
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b, l); err != nil {
		return nil, fmt.Errorf("reading ledger %s: %w", path, err)
	}
	return l, nil
}

// Worst is the most one call can cost: the per-image price, plus the whole
// timeout billed at the run-time rate.
func Worst(perImage float64, timeout time.Duration) float64 {
	return perImage + timeout.Seconds()*SecondRate
}

// Cost is what a finished call is counted as: the per-image price, plus the
// whole request time billed at the run-time rate. The caption step cannot
// run longer than the request it is part of, so this never undercounts.
func Cost(perImage float64, took time.Duration) float64 {
	return perImage + took.Seconds()*SecondRate
}

// Allow says whether a call that could cost up to worst may be made.
func (l *Ledger) Allow(worst, limit float64) error {
	if l.Spent+worst > limit {
		return fmt.Errorf("%w (spent %.4f of %.4f credits; this call could cost up to %.4f)", ErrOverLimit, l.Spent, limit, worst)
	}
	return nil
}

// Record adds a finished call and saves the ledger at once, so a crash
// cannot lose a charge.
func (l *Ledger) Record(c Charge) error {
	l.Spent += c.Credits
	l.Charges = append(l.Charges, c)
	if err := os.MkdirAll(filepath.Dir(l.path), 0o755); err != nil {
		return err
	}
	b, err := json.MarshalIndent(l, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(l.path, append(b, '\n'), 0o644)
}
