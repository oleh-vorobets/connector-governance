package main

import (
	"regexp"
	"strings"
	"testing"
	"time"

	"connector-agent/internal/state"
)

func at(t *testing.T, text string) *time.Time {
	t.Helper()
	parsed, err := time.Parse(time.RFC3339Nano, text)
	must(t, err)
	return &parsed
}

func statusLines(version, checkIn, repair string) string {
	return "Applied version: " + version + "\nLast check-in: " + checkIn + "\nLast repair: " + repair + "\n"
}

func TestStatusPrintsTheStoredState(t *testing.T) {
	for _, tt := range []struct {
		name            string
		version         int
		checkIn, repair string
		want            string
	}{
		{"everything", 14, "2026-12-27T15:00:00Z", "2026-12-27T14:00:00Z",
			statusLines("14", "2026-12-27T15:00:00Z", "2026-12-27T14:00:00Z")},
		{"another time zone and parts of a second", 14, "2026-12-27T17:00:00.25+02:00", "2026-12-27T09:00:00.25-05:00",
			statusLines("14", "2026-12-27T15:00:00Z", "2026-12-27T14:00:00Z")},
		{"never repaired", 14, "2026-12-27T15:00:00Z", "",
			statusLines("14", "2026-12-27T15:00:00Z", "never")},
		{"never checked in", 14, "", "2026-12-27T14:00:00Z",
			statusLines("14", "never", "2026-12-27T14:00:00Z")},
		{"version 0", 0, "", "", statusLines("0", "never", "never")},
	} {
		t.Run(tt.name, func(t *testing.T) {
			c := newComputer(t)
			applied := testPolicy(tt.version)
			stored := state.State{Credential: storedCredential, Policy: &applied}
			if tt.checkIn != "" {
				stored.LastCheckIn = at(t, tt.checkIn)
			}
			if tt.repair != "" {
				stored.RestoredAt = at(t, tt.repair)
			}
			c.save(t, stored)
			before := tree(t, c.root)

			got := command(t, "status", "--root", c.root)

			got.expectCode(t, 0)
			if got.stdout != tt.want {
				t.Errorf("stdout = %q, want %q", got.stdout, tt.want)
			}
			expectUnchanged(t, c.root, before)
		})
	}
}

func TestStatusWithoutState(t *testing.T) {
	c := newComputer(t)
	before := tree(t, c.root)

	got := command(t, "status", "--root", c.root)

	got.expectCode(t, 0)
	for _, want := range []string{
		`(?i)\b(no policy|none)\b`,
		`(?i)\bblocked\b`,
		`(?m)^Last check-in: never$`,
		`(?m)^Last repair: never$`,
	} {
		if !regexp.MustCompile(want).MatchString(got.stdout) {
			t.Errorf("stdout = %q, want a match for %s", got.stdout, want)
		}
	}
	expectUnchanged(t, c.root, before)
}

func TestStatusReportsADamagedState(t *testing.T) {
	c := newComputer(t)
	c.put(t, stateFile, `{"credential": "`+storedCredential+`", "policy": `+policyContents, 0o600)
	before := tree(t, c.root)

	got := command(t, "status", "--root", c.root)

	got.expectCode(t, 1)
	if strings.TrimSpace(got.stderr) == "" {
		t.Error("stderr is empty, want a message")
	}
	expectUnchanged(t, c.root, before)
}

func TestStatusWorksWhileTheAgentRuns(t *testing.T) {
	c := newComputer(t)
	applied := testPolicy(14)
	c.save(t, state.State{Policy: &applied, LastCheckIn: at(t, "2026-12-27T15:00:00Z")})
	defer c.lock(t)()
	before := tree(t, c.root)

	got := command(t, "status", "--root", c.root)

	got.expectCode(t, 0)
	if want := statusLines("14", "2026-12-27T15:00:00Z", "never"); got.stdout != want {
		t.Errorf("stdout = %q, want %q", got.stdout, want)
	}
	expectUnchanged(t, c.root, before)
}
