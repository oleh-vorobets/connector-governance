package enforcer_test

import (
	"os"
	"testing"
	"testing/synctest"
	"time"

	"connector-agent/internal/policy"
)

func TestOnceKeepsTheNewRequirementsWhenALaterFileFails(t *testing.T) {
	for name, applied := range map[string]*policy.Policy{"first policy": nil, "later policy": &versionOne} {
		t.Run(name, func(t *testing.T) {
			s := newFakeServer(t)
			s.offer(versionTwo)
			c := newComputer(t, s.url)
			if applied != nil {
				c.seed(t, *applied)
			}
			c.block(t, "rules/blocked.rules", 1)

			if err := c.once(t); err == nil {
				t.Error("Once returned nil although a file is missing")
			}

			sent := s.received(t, 2)[1]
			sent.expect(t, "failure", "write_failed")
			sent.expectApplied(t, nil)
			sent.expect(t, "restoredAt", nil)
			c.expectUnfinished(t, "after the pass", applied)
			c.expectFile(t, "after the pass", "rules/new.rules", "new")
			if applied != nil {
				c.expectFile(t, "after the pass", "rules/old.rules", "old")
			}
		})
	}
}

func TestRunFinishesTheUpdateAfterARestartWithoutAServer(t *testing.T) {
	for name, tamper := range map[string]func(t *testing.T, c *computer){
		"untouched": func(*testing.T, *computer) {},
		"requirements changed": func(t *testing.T, c *computer) {
			c.writeFile(t, "requirements.toml", "tampered")
		},
		"requirements deleted": func(t *testing.T, c *computer) {
			if err := os.Remove(c.path("requirements.toml")); err != nil {
				t.Fatal(err)
			}
		},
	} {
		t.Run(name, func(t *testing.T) {
			_, c, unblock := halfUpdated(t)
			c.config.Connect = failToConnect
			synctest.Test(t, func(t *testing.T) {
				c.steerWaits()
				c.start(t)
				synctest.Wait()
				c.expectUnfinished(t, "after the restart", &versionOne)

				tamper(t, c)
				time.Sleep(6 * time.Second)
				synctest.Wait()
				c.expectUnfinished(t, "after a retry", &versionOne)

				unblock()
				time.Sleep(5 * time.Second)
				synctest.Wait()
				c.expectFinished(t, "after the obstacle is gone")
			})
		})
	}
}

func TestRunChecksInAtOnceWhenARetryFinishesTheUpdate(t *testing.T) {
	s, c, unblock := halfUpdated(t)
	c.config.RepairEvery = 20 * time.Millisecond
	w := c.steerWaits()
	c.start(t)
	w.next(t)
	before := s.last(t)
	before.expect(t, "failure", "write_failed")
	before.expectApplied(t, nil)

	unblock()
	w.next(t)

	c.expectFinished(t, "after the obstacle is gone")
	after := s.last(t)
	after.expect(t, "failure", nil)
	after.expectApplied(t, &versionTwo)
	after.expect(t, "restoredAt", nil)
}

func TestOnceAppliesANewerPolicyOverAnUnfinishedUpdate(t *testing.T) {
	s, c, _ := halfUpdated(t)
	c.expectUnfinished(t, "before version 3", &versionOne)
	versionThree := requirementsFirst(3, "three", policy.File{Path: "skills/three.md", Contents: "three"})
	s.offer(versionThree)

	c.mustOnce(t)

	c.inForce(t, "after version 3", versionThree)
	expectStored(t, c.load(t), versionThree)
	c.missing(t, "rules/old.rules")
	c.missing(t, "rules/new.rules")
	last := s.last(t)
	last.expect(t, "failure", nil)
	last.expectApplied(t, &versionThree)
	last.expect(t, "restoredAt", nil)
}

func TestOnceKeepsUnfinishedRequirementsWhenNewerOnesCannotBeWritten(t *testing.T) {
	s, c, _ := halfUpdated(t)
	s.offer(testPolicy(3, "three", policy.File{Path: "skills/three.md", Contents: "three"}))
	c.block(t, "requirements.toml", 1)

	if err := c.once(t); err == nil {
		t.Error("Once returned nil although version 3 is not applied")
	}

	c.expectFile(t, "after version 3 was refused", "requirements.toml", "two")
	last := s.last(t)
	last.expect(t, "failure", "write_failed")
	last.expectApplied(t, nil)
	last.expect(t, "restoredAt", nil)
}
