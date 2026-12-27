package main

import (
	"strings"
	"testing"
	"time"

	"connector-agent/internal/state"
)

func TestASecondAgentStopsAtOnce(t *testing.T) {
	for _, name := range []string{"once", "run"} {
		t.Run(name, func(t *testing.T) {
			s := newFakeServer(t, testPolicy(15))
			c := newComputer(t)
			c.install(t, s.url)
			stored := testPolicy(14)
			c.save(t, state.State{Policy: &stored})
			c.put(t, policyFolder+"/requirements.toml", "# a change that a working agent repairs\n", 0o644)
			release := c.lock(t)
			before := tree(t, c.path(policyFolder))

			started := time.Now()
			refused := command(t, name, "--root", c.root)
			if took := time.Since(started); took > 2*time.Second {
				t.Errorf("it took %v to stop, want at once", took)
			}
			refused.expectCode(t, 1)
			if !strings.Contains(refused.stderr, "already running") {
				t.Errorf("stderr = %q, want it to say that the agent is already running", refused.stderr)
			}
			expectUnchanged(t, c.path(policyFolder), before)

			release()
			working := start(t, name, "--root", c.root)
			eventually(t, "the policy is in force", func() bool { return c.verify(testPolicy(15)) == nil })
			if name == "run" {
				working.cancel()
			}
			working.wait(t).expectCode(t, 0)
		})
	}
}
