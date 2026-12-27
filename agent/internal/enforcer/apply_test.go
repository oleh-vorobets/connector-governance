package enforcer_test

import (
	"fmt"
	"net/http"
	"os"
	"testing"
	"time"

	"connector-agent/internal/policy"
)

func TestOnceAppliesAndReportsTheFirstPolicy(t *testing.T) {
	for _, version := range []int{0, 14} {
		t.Run(fmt.Sprintf("version %d", version), func(t *testing.T) {
			s := newFakeServer(t)
			p := testPolicy(version, "first", policy.File{Path: "rules/default.rules", Contents: "rules"})
			s.offer(p)
			c := newComputer(t, s.url)

			c.mustOnce(t)

			c.inForce(t, "after the pass", p)
			expectStored(t, c.load(t), p)
			sent := s.received(t, 2)
			sent[0].expectApplied(t, nil)
			sent[1].expectApplied(t, &p)
			for _, report := range sent {
				report.expect(t, "failure", nil)
				report.expect(t, "restoredAt", nil)
			}
		})
	}
}

func TestOnceChecksInOnceWhenThePolicyIsCurrent(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(3, "three")
	s.offer(p)
	c := newComputer(t, s.url)
	c.seed(t, p)
	started := time.Now()

	c.mustOnce(t)

	s.received(t, 1)[0].expectApplied(t, &p)
	c.inForce(t, "after the pass", p)
	stored := c.load(t)
	expectStored(t, stored, p)
	expectRecent(t, "stored LastCheckIn", stored.LastCheckIn, started)
}

func TestOnceFailsWhenNoPolicyEverArrives(t *testing.T) {
	s := newFakeServer(t)
	s.answerWith(func(int) (int, any) {
		return http.StatusOK, map[string]any{"policy": nil, "checkInSeconds": 60}
	})
	c := newComputer(t, s.url)

	if err := c.once(t); err == nil {
		t.Error("Once returned nil although no policy was ever applied")
	}
	c.inForce(t, "after the pass", policy.Blocking())
}

func TestOnceSucceedsWhenOnlyTheReportFails(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(1, "one")
	s.offer(p)
	s.answerWith(func(checkIn int) (int, any) {
		if checkIn == 1 {
			return 0, nil
		}
		return http.StatusInternalServerError, map[string]any{"message": "Internal server error"}
	})
	c := newComputer(t, s.url)

	c.mustOnce(t)

	s.received(t, 2)
	c.inForce(t, "after the pass", p)
	expectStored(t, c.load(t), p)
}

func TestOnceRemovesOnlyFilesOfTheOlderPolicy(t *testing.T) {
	kept := policy.File{Path: "rules/kept.rules", Contents: "kept"}
	older := testPolicy(1, "one", kept, policy.File{Path: "rules/old.rules", Contents: "old"})
	newer := testPolicy(2, "two", kept)
	s := newFakeServer(t)
	s.offer(newer)
	c := newComputer(t, s.url)
	c.seed(t, older)
	unrelated := []string{"config.toml", "rules/own.rules"}
	for _, name := range unrelated {
		c.writeFile(t, name, "not from the agent")
	}

	c.mustOnce(t)

	c.inForce(t, "after the pass", newer)
	c.missing(t, "rules/old.rules")
	for _, name := range unrelated {
		if got, err := os.ReadFile(c.path(name)); err != nil || string(got) != "not from the agent" {
			t.Errorf("unrelated %s = %q, %v", name, got, err)
		}
	}
	sent := s.received(t, 2)
	sent[0].expectApplied(t, &older)
	sent[1].expectApplied(t, &newer)
}
