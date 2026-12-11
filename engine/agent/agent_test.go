package agent

import (
	"encoding/json"
	"testing"
)

func call(name, args string) ToolCall {
	var tc ToolCall
	tc.Function.Name = name
	tc.Function.Arguments = json.RawMessage(args)
	return tc
}

func TestPositionReadsWhatModelsSend(t *testing.T) {
	for args, want := range map[string]int{`{"position": 7}`: 7, `{"position": "12"}`: 12} {
		got, err := position(call("flip", args))
		if err != nil || got != want {
			t.Errorf("%s: got %d, %v; want %d", args, got, err, want)
		}
	}
	for name, args := range map[string]string{
		"flip":  `{"position": "seven"}`,
		"peek":  `{"position": 7}`,
		"flip ": `{}`,
	} {
		if _, err := position(call(name, args)); err == nil {
			t.Errorf("%s %s: want a refusal", name, args)
		}
	}
}

// Replies recorded from gpt-oss:20b on 2026-12-10, as Ollama reported them.
func TestLooseCallsFromRealReplies(t *testing.T) {
	// Reasoning, then the call: Ollama could not read it, the intent is plain.
	tc, ok := callAtEnd(rawReply(`error parsing tool call: raw='We have confusion. The user instructs to flip cards. We must use flip tool. They previously attempted flips but got errors. Now we should just make a flip. We'll proceed with next card 10.{"position":10}', err=invalid character 'W' looking for beginning of value`))
	if pos, err := position(tc); !ok || err != nil || pos != 10 {
		t.Errorf("reasoning then call: got %d, %v, %v; want 10", pos, ok, err)
	}
	// Reasoning with no call: nothing to play.
	if _, ok := callAtEnd(rawReply(`error parsing tool call: raw='We should flip a new card.', err=invalid character 'W' looking for beginning of value`)); ok {
		t.Error("no call in the reply, but one was found")
	}
	// The arguments alone, sent as text instead of a call.
	text := `{"position":6}`
	tc, ok = callAtEnd(text)
	if pos, _ := position(tc); !ok || !isOnlyCall(text) || pos != 6 {
		t.Errorf("text call: got %d, %v", pos, ok)
	}
	// Words are never taken as a call.
	if _, ok := callAtEnd("We’re stuck."); ok {
		t.Error("a sentence was taken as a call")
	}
}
