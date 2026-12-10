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
