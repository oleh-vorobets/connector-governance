package main

import (
	"errors"
	"io"
	"strings"
	"testing"
	"testing/iotest"
)

const inputLimit = 16 << 20

func TestHookReadsTheToolNameFromItsInput(t *testing.T) {
	for _, tt := range []struct {
		name, stdin string
		allowed     bool
	}{
		{"other fields around it", `{"session_id": "s1", "tool_input": {"query": ["a", 1, null]},
			"tool_name": "mcp__slack__search", "turn": 3}` + "\n", true},
		{"nothing", "", false},
		{"only spaces", " \n", false},
		{"not JSON", "mcp__slack__search", false},
		{"cut off", `{"tool_name": "mcp__slack__search"`, false},
		{"a string instead of an object", `"mcp__slack__search"`, false},
		{"a list instead of an object", `[` + slackCall + `]`, false},
		{"null instead of an object", `null`, false},
		{"no tool_name", `{"session_id": "s1"}`, false},
		{"tool_name only inside another field", `{"tool_input": ` + slackCall + `}`, false},
		{"empty tool_name", `{"tool_name": ""}`, false},
		{"tool_name is null", `{"tool_name": null}`, false},
		{"tool_name is a number", `{"tool_name": 7}`, false},
		{"tool_name is a list", `{"tool_name": ["mcp__slack__search"]}`, false},
		{"tool_name is an object", `{"tool_name": {"name": "mcp__slack__search"}}`, false},
		{"text after the object", slackCall + " x", false},
		{"a second object", slackCall + "\n" + slackCall, false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			newComputerWith(t, allowsSlack).hook(t, tt.stdin).expectHook(t, tt.allowed)
		})
	}
}

func TestHookRefusesInputThatFailsPartWay(t *testing.T) {
	c := newComputerWith(t, allowsSlack)
	stdin := io.MultiReader(strings.NewReader(slackCall), iotest.ErrReader(errors.New("broken pipe")))

	startWith(t, stdin, "hook", "--root", c.root).wait(t).expectRefused(t)
}

func TestHookRefusesInputOverTheLimit(t *testing.T) {
	const head, tail = `{"tool_input": "`, `", "tool_name": "mcp__slack__search"}`
	largest := head + strings.Repeat("a", inputLimit-len(head)-len(tail)) + tail
	c := newComputerWith(t, allowsSlack)

	t.Run("exactly 16 MiB", func(t *testing.T) {
		c.hook(t, largest).expectAllowed(t)
	})
	// The first 16 MiB are a complete object, so an agent that only stops reading there would allow it.
	t.Run("one byte more", func(t *testing.T) {
		c.hook(t, largest+"\n").expectRefused(t)
	})
}
