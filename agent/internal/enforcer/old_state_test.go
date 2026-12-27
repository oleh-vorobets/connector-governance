package enforcer_test

import (
	"os"
	"testing"

	"connector-agent/internal/policy"
)

// seedOldState leaves the computer as an agent did that did not know digests yet.
func (c *computer) seedOldState(t *testing.T) (applied policy.Policy) {
	t.Helper()
	text := `{"credential": "` + storedCredential + `", "policy": {"version": 4, "files": [
		{"path": "rules/default.rules", "contents": "rules"},
		{"path": "requirements.toml", "contents": "four"}]}}`
	if err := os.WriteFile(c.config.StateFile, []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
	applied = policy.Policy{Version: 4, Files: []policy.File{
		{Path: "rules/default.rules", Contents: "rules"}, requirements("four"),
	}}
	c.writePolicy(t, applied)
	return applied
}

func TestOnceUpdatesAnOldStateWithoutDigest(t *testing.T) {
	rules := policy.File{Path: "rules/default.rules", Contents: "rules"}
	for _, tc := range []struct {
		name    string
		offered policy.Policy
	}{
		{"same version and files", testPolicy(4, "four", rules)},
		{"newer version", testPolicy(5, "five")},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			s.offer(tc.offered)
			c := newComputer(t, s.url)
			old := c.seedOldState(t)
			c.writeFile(t, "requirements.toml", "tampered")
			s.answerWith(func(checkIn int) (int, any) {
				if checkIn == 1 {
					c.inForce(t, "at the first check-in", old)
				}
				return 0, nil
			})

			c.mustOnce(t)

			s.enrolled(t, 0)
			sent := s.received(t, 2)
			sent[0].expectApplied(t, nil)
			sent[1].expectApplied(t, &tc.offered)
			for _, report := range sent {
				report.expect(t, "failure", nil)
				if report.credential != storedCredential {
					t.Errorf("checked in with %q, want the stored credential", report.credential)
				}
			}
			c.inForce(t, "after the pass", tc.offered)
			expectStored(t, c.load(t), tc.offered)
		})
	}
}

func TestOnceKeepsAnOldStateInForceWhenTheServerIsDown(t *testing.T) {
	c := newComputer(t, unreachableURL())
	old := c.seedOldState(t)
	c.writeFile(t, "requirements.toml", "tampered")

	if err := c.once(t); err == nil {
		t.Error("Once returned nil although the server is unreachable")
	}
	c.inForce(t, "after the pass", old)
	expectStored(t, c.load(t), old)
}
