package main

import "testing"

const (
	requirementsFile = policyFolder + "/requirements.toml"
	notApproved      = "Your company has not approved this connector.\n"

	slackCall   = `{"tool_name": "mcp__slack__search"}`
	allowsSlack = "# connector-agent allows: mcp__slack__\n"
)

func newComputerWith(t *testing.T, requirements string) computer {
	t.Helper()
	c := newComputer(t)
	c.put(t, requirementsFile, requirements, 0o644)
	return c
}

// hook also checks that the command leaves the computer as it was, whatever it decides.
func (c computer) hook(t *testing.T, stdin string) result {
	t.Helper()
	before := tree(t, c.root)
	got := commandWith(t, stdin, "hook", "--root", c.root)
	expectUnchanged(t, c.root, before)
	return got
}

func (r result) expectHook(t *testing.T, allowed bool) {
	t.Helper()
	if allowed {
		r.expectAllowed(t)
	} else {
		r.expectRefused(t)
	}
}

func (r result) expectAllowed(t *testing.T) {
	t.Helper()
	if want := (result{}); r != want {
		t.Errorf("hook = %+v, want the call allowed: %+v", r, want)
	}
}

func (r result) expectRefused(t *testing.T) {
	t.Helper()
	if want := (result{code: 2, stderr: notApproved}); r != want {
		t.Errorf("hook = %+v, want the call refused: %+v", r, want)
	}
}
