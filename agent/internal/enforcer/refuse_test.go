package enforcer_test

import (
	"os"
	"strings"
	"testing"

	"connector-agent/internal/enforcer"
	"connector-agent/internal/policy"
)

const requirementsBlocked = "requirements.toml that cannot be replaced"

var offeredDigest = `"digest": "` + strings.Repeat("9f", 32) + `"`

var refusedPolicies = []struct {
	name    string
	offered string
	failure string
}{
	{"path outside the folder", `{"version": 9, ` + offeredDigest + `, "files": [
		{"path": "../x", "contents": "outside"},
		{"path": "requirements.toml", "contents": "refused"}]}`, "invalid_policy"},
	{"no requirements.toml", `{"version": 9, ` + offeredDigest + `, "files": [
		{"path": "rules/default.rules", "contents": "refused"}]}`, "invalid_policy"},
	{"version of the wrong type", `{"version": "9", ` + offeredDigest + `, "files": [
		{"path": "requirements.toml", "contents": "refused"}]}`, "invalid_policy"},
	{"files of the wrong type", `{"version": 9, ` + offeredDigest + `, "files": "requirements.toml"}`, "invalid_policy"},
	{"no digest", `{"version": 9, "files": [
		{"path": "requirements.toml", "contents": "refused"}]}`, "invalid_policy"},
	{"malformed digest", `{"version": 9, "digest": "9AB0", "files": [
		{"path": "requirements.toml", "contents": "refused"}]}`, "invalid_policy"},
	{requirementsBlocked, `{"version": 9, ` + offeredDigest + `, "files": [
		{"path": "rules/default.rules", "contents": "refused"},
		{"path": "requirements.toml", "contents": "refused"}]}`, "write_failed"},
}

func (c *computer) blockRefused(t *testing.T, name string) {
	t.Helper()
	if name == requirementsBlocked {
		c.block(t, "requirements.toml", 1)
	}
}

func TestOnceRefusesAPolicyAndKeepsThePreviousOne(t *testing.T) {
	previous := testPolicy(5, "five", policy.File{Path: "rules/default.rules", Contents: "rules"})
	for _, tc := range refusedPolicies {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			s.offerRaw(tc.offered)
			c := newComputer(t, s.url)
			c.seed(t, previous)
			c.blockRefused(t, tc.name)

			expectRefusal(t, s, c, tc.failure, &previous)

			c.inForce(t, "after the pass", previous)
			expectStored(t, c.load(t), previous)
		})
		t.Run(tc.name+", nothing applied before", func(t *testing.T) {
			s := newFakeServer(t)
			s.offerRaw(tc.offered)
			c := newComputer(t, s.url)
			c.blockRefused(t, tc.name)

			expectRefusal(t, s, c, tc.failure, nil)

			c.inForce(t, "after the pass", policy.Blocking())
			if got := c.load(t).Policy; got != nil {
				t.Errorf("stored policy = %+v, want nil", got)
			}
		})
	}
}

func expectRefusal(t *testing.T, s *fakeServer, c *computer, failure string, applied *policy.Policy) {
	t.Helper()
	if err := c.once(t); err == nil {
		t.Error("Once returned nil although the current policy is not applied")
	}
	sent := s.received(t, 2)
	sent[0].expect(t, "failure", nil)
	sent[1].expect(t, "failure", failure)
	for _, report := range sent {
		report.expectApplied(t, applied)
		report.expect(t, "restoredAt", nil)
	}
	entries, err := os.ReadDir(c.etc)
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range entries {
		if entry.Name() != "codex" {
			t.Errorf("%s was written outside the policy folder", entry.Name())
		}
	}
}

func TestOnceClearsTheFailureAfterAGoodPolicy(t *testing.T) {
	for _, tc := range refusedPolicies {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			s.offerRaw(tc.offered)
			c := newComputer(t, s.url)
			c.seed(t, testPolicy(5, "five"))
			c.blockRefused(t, tc.name)
			e := enforcer.New(c.config)
			if err := once(t, e); err == nil {
				t.Error("Once returned nil although the current policy is not applied")
			}
			good := testPolicy(10, "ten")
			s.offer(good)

			if err := once(t, e); err != nil {
				t.Fatalf("Once with a good policy: %v", err)
			}

			last := s.received(t, 4)[3]
			last.expectApplied(t, &good)
			last.expect(t, "failure", nil)
			c.inForce(t, "after the good policy", good)
		})
	}
}
