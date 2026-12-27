package main

import (
	"testing"

	"connector-agent/internal/policy"
)

func TestRunWorksUntilItIsStopped(t *testing.T) {
	s := newFakeServer(t, testPolicy(14))
	c := newComputer(t)
	c.install(t, s.url)

	running := start(t, "run", "--root", c.root)
	eventually(t, "the policy is in force", func() bool { return c.verify(testPolicy(14)) == nil })
	running.expectRunning(t)

	running.stop(t).expectCode(t, 0)
	c.expectInForce(t, testPolicy(14))
}

func TestRunBlocksWhileSettingsAreMissing(t *testing.T) {
	c := newComputer(t)

	running := start(t, "run", "--root", c.root)
	eventually(t, "the blocking policy is in force", func() bool { return c.verify(policy.Blocking()) == nil })
	running.expectRunning(t)
	c.expectInForce(t, policy.Blocking())

	running.stop(t).expectCode(t, 0)
}
