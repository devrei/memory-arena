package agent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"time"

	"memory-arena/table"
)

// Agent is one model's settings.
type Agent struct {
	Client  *Ollama
	Model   string
	Think   any // reasoning effort ("low", "medium", "high") or true/false; nil leaves the model's default
	Context int // context window in tokens: the whole game must fit, or the model would silently lose its earliest flips
	Seed    int // makes the model's sampling repeatable
	// Patience is how many replies in a row may pass without a legal flip
	// before the game is given up.
	Patience int
	MaxTurns int           // the game is given up after this many turns
	Timeout  time.Duration // longest wait for one reply
}

// Step is one reply from the model, for the log.
type Step struct {
	Ms           int64  `json:"ms"`
	Thinking     string `json:"thinking,omitempty"`
	Text         string `json:"text,omitempty"`
	Calls        []Call `json:"calls,omitempty"`
	Problem      string `json:"problem,omitempty"` // a reply that could not be read, as Ollama reported it
	PromptTokens int    `json:"promptTokens"`
	OutputTokens int    `json:"outputTokens"`
}

// Call is one tool call and what came of it.
type Call struct {
	Name    string          `json:"name"`
	Args    json.RawMessage `json:"args"`
	Result  string          `json:"result,omitempty"`
	Refused string          `json:"refused,omitempty"`
}

// Stats sum up how the model played by the rules.
type Stats struct {
	Replies     int   `json:"replies"`
	Flips       int   `json:"flips"`
	Refused     int   `json:"refused"`     // illegal flips, or calls the program could not read
	TextReplies int   `json:"textReplies"` // replies with no tool call at all
	BadCalls    int   `json:"badCalls"`    // tool calls Ollama could not read
	MaxPrompt   int   `json:"maxPromptTokens"`
	WaitMs      int64 `json:"waitMs"` // time spent waiting for replies
}

// ErrGaveUp means the game stopped before the end; the log says why.
var ErrGaveUp = errors.New("game given up")

// Play runs the whole game. It always returns the steps taken so far, so a
// game that fails can still be read.
func (a *Agent) Play(ctx context.Context, tb *table.Table) ([]Step, Stats, error) {
	tool := Tool{Type: "function"}
	tool.Function.Name = table.FlipTool.Name
	tool.Function.Description = table.FlipTool.Description
	tool.Function.Parameters = table.FlipTool.Parameters
	tools := []Tool{tool}
	options := map[string]any{"num_ctx": a.Context, "seed": a.Seed}

	msgs := []Message{
		{Role: "system", Content: table.Rules},
		{Role: "user", Content: "The board:\n" + tb.Board()},
	}
	var steps []Step
	var st Stats
	stalled := 0
	for !tb.Over() {
		if tb.Turns() >= a.MaxTurns {
			return steps, st, fmt.Errorf("%w: %d turns played, the limit", ErrGaveUp, tb.Turns())
		}
		if stalled >= a.Patience {
			return steps, st, fmt.Errorf("%w: %d replies in a row without a legal flip", ErrGaveUp, stalled)
		}
		cctx, cancel := context.WithTimeout(ctx, a.Timeout)
		start := time.Now()
		r, err := a.Client.Chat(cctx, a.Model, msgs, tools, a.Think, options)
		cancel()
		var bad *BadCallError
		if errors.As(err, &bad) {
			st.Replies++
			st.BadCalls++
			stalled++
			steps = append(steps, Step{Ms: time.Since(start).Milliseconds(), Problem: bad.Ollama})
			msgs = append(msgs, Message{Role: "user", Content: `Your last flip call could not be read. Call flip again with only the arguments, such as {"position": 7}.`})
			continue
		}
		if err != nil {
			return steps, st, err
		}
		step := Step{
			Ms: time.Since(start).Milliseconds(), Thinking: r.Message.Thinking, Text: r.Message.Content,
			PromptTokens: r.PromptTokens, OutputTokens: r.OutputTokens,
		}
		st.Replies++
		st.WaitMs += step.Ms
		st.MaxPrompt = max(st.MaxPrompt, r.PromptTokens)
		// Ollama drops the start of a conversation that outgrows the
		// window, without saying so. The player would forget early flips
		// for a reason that has nothing to do with its memory, so stop.
		if r.PromptTokens+r.OutputTokens >= a.Context*95/100 {
			steps = append(steps, step)
			return steps, st, fmt.Errorf("%w: the conversation (%d tokens) has nearly filled the %d-token context", ErrGaveUp, r.PromptTokens, a.Context)
		}

		// The reasoning is logged but not sent back: the conversation
		// keeps what the model said and did, and stays shorter.
		msgs = append(msgs, Message{Role: "assistant", Content: r.Message.Content, ToolCalls: r.Message.ToolCalls})
		if len(r.Message.ToolCalls) == 0 {
			st.TextReplies++
			stalled++
			steps = append(steps, step)
			msgs = append(msgs, Message{Role: "user", Content: "Play by calling the flip tool with a card number."})
			continue
		}
		flipped := false
		for _, tc := range r.Message.ToolCalls {
			c := Call{Name: tc.Function.Name, Args: tc.Function.Arguments}
			switch pos, err := position(tc); {
			case tb.Over():
				c.Refused = "the game is over"
			case err != nil:
				c.Refused = err.Error()
			default:
				out, err := tb.Flip(pos)
				if err != nil {
					c.Refused = err.Error()
				} else {
					c.Result = out
					flipped = true
					st.Flips++
				}
			}
			reply := c.Result
			if c.Refused != "" {
				st.Refused++
				reply = "Refused: " + c.Refused
			}
			step.Calls = append(step.Calls, c)
			msgs = append(msgs, Message{Role: "tool", ToolName: table.FlipTool.Name, Content: reply})
		}
		steps = append(steps, step)
		if flipped {
			stalled = 0
		} else {
			stalled++
		}
	}
	return steps, st, nil
}

// position reads the card number from a flip call. Models sometimes send a
// number as a string ("7"); that is accepted, since the meaning is plain.
func position(tc ToolCall) (int, error) {
	if tc.Function.Name != table.FlipTool.Name {
		return 0, fmt.Errorf("there is no tool %q; the only tool is flip", tc.Function.Name)
	}
	var in struct {
		Position json.RawMessage `json:"position"`
	}
	if err := json.Unmarshal(tc.Function.Arguments, &in); err != nil || len(in.Position) == 0 {
		return 0, fmt.Errorf("flip needs a position, such as {\"position\": 7}")
	}
	var n int
	if err := json.Unmarshal(in.Position, &n); err == nil {
		return n, nil
	}
	var s string
	if err := json.Unmarshal(in.Position, &s); err == nil {
		if n, err := strconv.Atoi(s); err == nil {
			return n, nil
		}
	}
	return 0, fmt.Errorf("position must be a whole number, such as 7")
}
