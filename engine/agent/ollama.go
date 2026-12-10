// Package agent lets a language model running in Ollama play at a table.
// The model plays by calling the flip tool; the program runs each flip,
// refuses an illegal one and lets the model try again, and logs every reply.
package agent

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// BadCallError means the model tried to call a tool but wrote something
// Ollama could not read as a call (for example, reasoning mixed into the
// arguments). It is the model's mistake, not the program's: the model is
// told and asked again.
type BadCallError struct{ Ollama string }

func (e *BadCallError) Error() string { return "ollama: " + e.Ollama }

// Message is one chat turn.
type Message struct {
	Role      string     `json:"role"` // system, user, assistant or tool
	Content   string     `json:"content"`
	Thinking  string     `json:"thinking,omitempty"` // the model's reasoning, if it shows any
	ToolCalls []ToolCall `json:"tool_calls,omitempty"`
	ToolName  string     `json:"tool_name,omitempty"` // on a tool message: which tool answered
}

// ToolCall is the model asking for a tool to be run. The model never runs
// code itself: the program runs it and sends back the result.
type ToolCall struct {
	Function struct {
		Name      string          `json:"name"`
		Arguments json.RawMessage `json:"arguments"`
	} `json:"function"`
}

// Tool is a tool offered to the model, in Ollama's (and OpenAI's) form.
type Tool struct {
	Type     string `json:"type"` // "function"
	Function struct {
		Name        string         `json:"name"`
		Description string         `json:"description"`
		Parameters  map[string]any `json:"parameters"`
	} `json:"function"`
}

// Ollama talks to an Ollama server's chat API.
type Ollama struct {
	BaseURL string // e.g. http://localhost:11434
	HTTP    *http.Client
}

func NewOllama(baseURL string) *Ollama {
	return &Ollama{BaseURL: baseURL, HTTP: &http.Client{Timeout: 10 * time.Minute}}
}

// Reply is the model's answer and what it cost.
type Reply struct {
	Message      Message
	PromptTokens int // tokens the model read, the whole conversation so far
	OutputTokens int
}

type chatRequest struct {
	Model    string         `json:"model"`
	Messages []Message      `json:"messages"`
	Tools    []Tool         `json:"tools,omitempty"`
	Think    any            `json:"think,omitempty"`
	Stream   bool           `json:"stream"`
	Options  map[string]any `json:"options,omitempty"`
}

type chatResponse struct {
	Message         Message `json:"message"`
	PromptEvalCount int     `json:"prompt_eval_count"`
	EvalCount       int     `json:"eval_count"`
	Error           string  `json:"error"`
}

// Chat sends the conversation with the tools on offer and returns the reply.
func (o *Ollama) Chat(ctx context.Context, model string, msgs []Message, tools []Tool, think any, options map[string]any) (Reply, error) {
	body, err := json.Marshal(chatRequest{Model: model, Messages: msgs, Tools: tools, Think: think, Options: options})
	if err != nil {
		return Reply{}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, o.BaseURL+"/api/chat", bytes.NewReader(body))
	if err != nil {
		return Reply{}, err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := o.HTTP.Do(req)
	if err != nil {
		return Reply{}, err
	}
	defer resp.Body.Close()
	var r chatResponse
	if err := json.NewDecoder(resp.Body).Decode(&r); err != nil {
		return Reply{}, fmt.Errorf("reading ollama's answer (%s): %w", resp.Status, err)
	}
	if r.Error != "" {
		if strings.HasPrefix(r.Error, "error parsing tool call") {
			return Reply{}, &BadCallError{Ollama: r.Error}
		}
		return Reply{}, fmt.Errorf("ollama: %s", r.Error)
	}
	if resp.StatusCode != http.StatusOK {
		return Reply{}, fmt.Errorf("ollama answered %s", resp.Status)
	}
	return Reply{Message: r.Message, PromptTokens: r.PromptEvalCount, OutputTokens: r.EvalCount}, nil
}
