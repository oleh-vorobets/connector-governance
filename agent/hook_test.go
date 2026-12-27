package main

import (
	"strings"
	"testing"
	"time"

	"connector-agent/internal/state"
)

func TestHookAllowsOnlyToolsWithAListedPrefix(t *testing.T) {
	for _, tt := range []struct {
		name, prefixes, tool string
		allowed              bool
	}{
		{"the only prefix", " mcp__slack__", "mcp__slack__search", true},
		{"the first of several", " mcp__slack__ mcp__linear__ mcp__notion__", "mcp__slack__search", true},
		{"one in the middle", " mcp__slack__ mcp__linear__ mcp__notion__", "mcp__linear__get_issue", true},
		{"the last of several", " mcp__slack__ mcp__linear__ mcp__notion__", "mcp__notion__fetch", true},
		{"another connector", " mcp__slack__ mcp__linear__", "mcp__notion__fetch", false},
		{"a longer server name", " mcp__slack__", "mcp__slack2__x", false},
		{"a shorter server name", " mcp__slack__", "mcp__sla__x", false},
		{"a prefix later in the name", " mcp__slack__", "x_mcp__slack__search", false},
		{"a tool that is not a connector's", " mcp__slack__", "Bash", false},
		{"an empty list", "", "mcp__slack__search", false},
		{"an empty list after a space", " ", "mcp__slack__search", false},
		{"more than one space between prefixes", " mcp__slack__  mcp__linear__ ", "mcp__notion__fetch", false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			c := newComputerWith(t, "# connector-agent allows:"+tt.prefixes+"\n")
			c.hook(t, `{"tool_name": "`+tt.tool+`"}`).expectHook(t, tt.allowed)
		})
	}
}

func TestHookNeedsExactlyOneLineWithTheList(t *testing.T) {
	for _, tt := range []struct {
		name, requirements string
		allowed            bool
	}{
		{"among other lines", "[features]\nhooks = true\n" + allowsSlack + "[hooks]\n", true},
		{"last, without a line ending", "[features]\n" + strings.TrimSuffix(allowsSlack, "\n"), true},
		{"Windows line endings", "[features]\r\n# connector-agent allows: mcp__slack__\r\n[hooks]\r\n", true},
		{"a very long list", "# connector-agent allows:" + strings.Repeat(" mcp__linear__", 10_000) + " mcp__slack__\n", true},
		{"also indented", allowsSlack + "  " + allowsSlack, true},
		{"also in the middle of a line", allowsSlack + "hooks = true " + allowsSlack, true},
		{"only indented", "  " + allowsSlack, false},
		{"only indented by a tab", "\t" + allowsSlack, false},
		{"only in the middle of a line", "hooks = true " + allowsSlack, false},
		{"no such line", "[features]\nhooks = true\n", false},
		{"an empty file", "", false},
		{"the same line twice", allowsSlack + allowsSlack, false},
		{"a second line that is empty", allowsSlack + "[features]\n# connector-agent allows:\n", false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			newComputerWith(t, tt.requirements).hook(t, slackCall).expectHook(t, tt.allowed)
		})
	}
}

func TestHookRefusesWithoutAReadablePolicy(t *testing.T) {
	t.Run("no policy folder", func(t *testing.T) {
		newComputer(t).hook(t, slackCall).expectRefused(t)
	})
	t.Run("no requirements.toml", func(t *testing.T) {
		c := newComputer(t)
		c.put(t, policyFolder+"/other.toml", allowsSlack, 0o644)
		c.hook(t, slackCall).expectRefused(t)
	})
	// Tests run as root, who can read a file of any mode, so a folder stands in for an unreadable file.
	t.Run("requirements.toml cannot be read", func(t *testing.T) {
		c := newComputer(t)
		c.put(t, requirementsFile+"/requirements.toml", allowsSlack, 0o644)
		c.hook(t, slackCall).expectRefused(t)
	})
}

func TestHookFollowsAPolicyChangeAtOnce(t *testing.T) {
	c := newComputerWith(t, allowsSlack)
	c.hook(t, slackCall).expectAllowed(t)

	c.put(t, requirementsFile, "# connector-agent allows: mcp__linear__\n", 0o644)
	c.hook(t, slackCall).expectRefused(t)

	c.put(t, requirementsFile, allowsSlack, 0o644)
	c.hook(t, slackCall).expectAllowed(t)
}

func TestHookIgnoresSettingsAndState(t *testing.T) {
	c := newComputerWith(t, allowsSlack)
	s := newFakeServer(t, testPolicy(15))
	c.install(t, s.url)
	stored := testPolicy(14)
	c.save(t, state.State{Credential: storedCredential, Policy: &stored})
	c.hook(t, slackCall).expectAllowed(t)
	s.enrolled(t, 0)

	c.put(t, settingsFile, "damaged", 0o600)
	c.put(t, stateFile, "damaged", 0o600)
	c.hook(t, slackCall).expectAllowed(t)
}

func TestHookWorksWhileTheAgentRuns(t *testing.T) {
	c := newComputerWith(t, allowsSlack)
	defer c.lock(t)()

	started := time.Now()
	c.hook(t, slackCall).expectAllowed(t)
	c.hook(t, `{"tool_name": "mcp__notion__fetch"}`).expectRefused(t)
	if took := time.Since(started); took > 2*time.Second {
		t.Errorf("two calls took %v, want an answer at once", took)
	}
}

func TestHookReadsThePolicyUnderTheRoot(t *testing.T) {
	allowing, blocking := newComputerWith(t, allowsSlack), newComputerWith(t, "# connector-agent allows:\n")
	for _, tt := range []struct {
		name string
		args func(root string) []string
	}{
		{"hook --root X", func(root string) []string { return []string{"hook", "--root", root} }},
		{"hook --root=X", func(root string) []string { return []string{"hook", "--root=" + root} }},
		{"--root X hook", func(root string) []string { return []string{"--root", root, "hook"} }},
		{"--root=X hook", func(root string) []string { return []string{"--root=" + root, "hook"} }},
	} {
		t.Run(tt.name, func(t *testing.T) {
			commandWith(t, slackCall, tt.args(allowing.root)...).expectAllowed(t)
			commandWith(t, slackCall, tt.args(blocking.root)...).expectRefused(t)
		})
	}
}
