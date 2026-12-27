package enforcer_test

import (
	"net/http"
	"os"
	"testing"
	"time"

	"connector-agent/internal/policy"
	"connector-agent/internal/state"
)

func TestOnceRepairsTamperedFilesBeforeTheFirstRequest(t *testing.T) {
	for _, tc := range []struct {
		name   string
		tamper func(t *testing.T, c *computer)
	}{
		{"changed", func(t *testing.T, c *computer) { c.writeFile(t, "requirements.toml", "tampered") }},
		{"deleted", func(t *testing.T, c *computer) {
			if err := os.Remove(c.path("rules/default.rules")); err != nil {
				t.Fatal(err)
			}
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			p := testPolicy(2, "two", policy.File{Path: "rules/default.rules", Contents: "rules"})
			s.offer(p)
			c := newComputer(t, s.url)
			c.seed(t, p)
			tc.tamper(t, c)
			s.beforeEach(func(*http.Request) { c.inForce(t, "at the request", p) })
			started := time.Now()

			c.mustOnce(t)

			repaired := s.received(t, 1)[0].restoredAt(t)
			expectRecent(t, "sent restoredAt", repaired, started)
			expectRecent(t, "stored RestoredAt", c.load(t).RestoredAt, started)

			c.mustOnce(t)

			again := s.received(t, 2)[1].restoredAt(t)
			if again == nil || !again.Equal(*repaired) {
				t.Errorf("later restoredAt = %v, want the same %v", again, repaired)
			}
		})
	}
}

func TestOnceDoesNotCountItsOwnWritesAsRepairs(t *testing.T) {
	s := newFakeServer(t)
	c := newComputer(t, s.url)
	connect := c.config.Connect
	c.config.Connect = failToConnect
	if err := c.once(t); err == nil {
		t.Error("Once returned nil although Connect failed")
	}
	c.config.Connect = connect
	s.offer(testPolicy(1, "one"))
	c.mustOnce(t)
	s.offer(testPolicy(2, "two"))
	c.mustOnce(t)
	c.mustOnce(t)

	for _, sent := range s.received(t, 5) {
		sent.expect(t, "restoredAt", nil)
	}
	if got := c.load(t).RestoredAt; got != nil {
		t.Errorf("stored RestoredAt = %v, want nil", got)
	}
}

func TestOnceFinishesAnInterruptedUpdate(t *testing.T) {
	older := testPolicy(1, "one", policy.File{Path: "rules/old.rules", Contents: "old"})
	pending := testPolicy(2, "two", policy.File{Path: "rules/new.rules", Contents: "new"})
	for _, tc := range []struct {
		name  string
		older *policy.Policy
	}{{"of the first policy", nil}, {"of a later policy", &older}} {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			s.offer(pending)
			c := newComputer(t, s.url)
			if tc.older == nil {
				c.writePolicy(t, policy.Blocking())
			} else {
				c.writePolicy(t, *tc.older)
			}
			c.writeFile(t, "rules/new.rules", "new")
			c.save(t, state.State{Credential: storedCredential, Policy: tc.older, Pending: &pending})
			s.beforeEach(func(*http.Request) { c.inForce(t, "at the request", pending) })

			c.mustOnce(t)

			sent := s.received(t, 1)[0]
			sent.expectApplied(t, &pending)
			sent.expect(t, "restoredAt", nil)
			stored := c.load(t)
			expectStored(t, stored, pending)
			if stored.RestoredAt != nil {
				t.Errorf("stored RestoredAt = %v, want nil", stored.RestoredAt)
			}
			c.missing(t, "rules/old.rules")
		})
	}
}

func TestOnceReturnsToThePolicyWhenPendingRequirementsCannotBeReplaced(t *testing.T) {
	p := testPolicy(1, "one", policy.File{Path: "rules/default.rules", Contents: "rules"})
	pending := testPolicy(2, "two", policy.File{Path: "rules/default.rules", Contents: "newer rules"})
	s := newFakeServer(t)
	s.offer(p)
	c := newComputer(t, s.url)
	c.writePolicy(t, p)
	c.writeFile(t, "rules/default.rules", "newer rules")
	c.block(t, "requirements.toml", 1)
	c.save(t, state.State{Credential: storedCredential, Policy: &p, Pending: &pending})
	s.beforeEach(func(*http.Request) { c.inForce(t, "at the request", p) })

	if err := c.once(t); err != nil {
		t.Logf("Once: %v", err)
	}

	c.inForce(t, "after the pass", p)
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.checkIns) == 0 {
		t.Fatal("the agent never checked in")
	}
	s.checkIns[0].expectApplied(t, &p)
	s.checkIns[0].expect(t, "restoredAt", nil)
}
