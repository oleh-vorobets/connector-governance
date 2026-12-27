package enforcer_test

import (
	"strings"
	"testing"

	"connector-agent/internal/policy"
)

func TestOnceReportsTheSamePolicyAfterARestart(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(14, "fourteen")
	s.offer(p)
	c := newComputer(t, s.url)

	c.mustOnce(t)
	c.mustOnce(t)

	sent := s.received(t, 3)
	sent[1].expectApplied(t, &p)
	sent[2].expectApplied(t, &p)
}

func TestOnceAppliesTheSameVersionWithAnotherDigest(t *testing.T) {
	kept := policy.File{Path: "rules/kept.rules", Contents: "kept"}
	older := testPolicy(3, "before", kept, policy.File{Path: "rules/old.rules", Contents: "old"})
	sameFiles := older
	sameFiles.Digest = strings.Repeat("c4", 32)
	for _, tc := range []struct {
		name    string
		offered policy.Policy
		removed []string
	}{
		{"other files", testPolicy(3, "after", kept), []string{"rules/old.rules"}},
		{"same files", sameFiles, nil},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			s.offer(tc.offered)
			c := newComputer(t, s.url)
			c.seed(t, older)

			c.mustOnce(t)

			c.inForce(t, "after the pass", tc.offered)
			for _, name := range tc.removed {
				c.missing(t, name)
			}
			stored := c.load(t)
			expectStored(t, stored, tc.offered)
			if stored.RestoredAt != nil {
				t.Errorf("stored RestoredAt = %v, want nil", stored.RestoredAt)
			}
			sent := s.received(t, 2)
			sent[0].expectApplied(t, &older)
			sent[1].expectApplied(t, &tc.offered)
			for _, report := range sent {
				report.expect(t, "failure", nil)
				report.expect(t, "restoredAt", nil)
			}
		})
	}
}
