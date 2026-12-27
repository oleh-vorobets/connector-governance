package enforcer_test

import (
	"net/http"
	"os"
	"sync"
	"testing"

	"connector-agent/internal/policy"
)

var withoutStoredPolicy = []struct {
	name    string
	prepare func(t *testing.T, c *computer)
}{
	{"new computer", func(*testing.T, *computer) {}},
	{"damaged state file", func(t *testing.T, c *computer) {
		c.writePolicy(t, testPolicy(7, "from an earlier run"))
		if err := os.WriteFile(c.config.StateFile, []byte(`{"credential": garbage`), 0o600); err != nil {
			t.Fatal(err)
		}
	}},
}

func TestOnceBlocksBeforeTheFirstRequest(t *testing.T) {
	for _, tc := range withoutStoredPolicy {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			p := testPolicy(1, "one")
			s.offer(p)
			c := newComputer(t, s.url)
			tc.prepare(t, c)
			var first sync.Once
			s.beforeEach(func(*http.Request) {
				first.Do(func() { c.inForce(t, "at the first request", policy.Blocking()) })
			})

			c.mustOnce(t)

			s.enrolled(t, 1)
			c.inForce(t, "after the pass", p)
			for _, sent := range s.received(t, 2) {
				sent.expect(t, "restoredAt", nil)
			}
		})
	}
}

func TestOnceBlocksWithoutAServer(t *testing.T) {
	for _, tc := range withoutStoredPolicy {
		t.Run(tc.name+", cannot connect", func(t *testing.T) {
			c := newComputer(t, "")
			c.config.Connect = failToConnect
			tc.prepare(t, c)

			if err := c.once(t); err == nil {
				t.Error("Once returned nil although Connect failed")
			}
			c.inForce(t, "after the pass", policy.Blocking())
		})
		t.Run(tc.name+", server unreachable", func(t *testing.T) {
			c := newComputer(t, unreachableURL())
			tc.prepare(t, c)

			if err := c.once(t); err == nil {
				t.Error("Once returned nil although the server is unreachable")
			}
			c.inForce(t, "after the pass", policy.Blocking())
		})
	}
}

func TestOnceKeepsTheStoredPolicyWhenTheServerIsDown(t *testing.T) {
	c := newComputer(t, unreachableURL())
	p := testPolicy(4, "four")
	c.seed(t, p)

	if err := c.once(t); err == nil {
		t.Error("Once returned nil although the server is unreachable")
	}
	c.inForce(t, "after the pass", p)
	expectStored(t, c.load(t), p)
}
