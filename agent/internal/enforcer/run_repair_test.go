package enforcer_test

import (
	"testing"
	"testing/synctest"
	"time"

	"connector-agent/internal/policy"
	"connector-agent/internal/server"
)

func TestRunRepairsWhileARequestHangs(t *testing.T) {
	stored := testPolicy(3, "three")
	for _, tc := range []struct {
		name    string
		prepare func(t *testing.T, c *computer)
		inForce policy.Policy
	}{
		{"stored policy", func(t *testing.T, c *computer) { c.seed(t, stored) }, stored},
		{"blocking policy", func(*testing.T, *computer) {}, policy.Blocking()},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			arrived := s.hang(t)
			c := newComputer(t, s.url)
			c.config.RepairEvery = 20 * time.Millisecond
			tc.prepare(t, c)
			c.start(t)
			await(t, "a request", arrived)

			c.writeFile(t, "requirements.toml", "tampered")

			eventually(t, "the tampered file is repaired", func() bool {
				return c.config.Folder.Verify(tc.inForce) == nil
			})
		})
	}
}

// The clock is fake inside synctest, so these run at once.
func TestRunRepairsEveryFiveSecondsByDefault(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := newComputer(t, "")
		c.config.Connect = failToConnect
		c.steerWaits()
		c.start(t)
		synctest.Wait()
		c.inForce(t, "after the start", policy.Blocking())

		c.writeFile(t, "requirements.toml", "tampered")
		time.Sleep(4 * time.Second)
		synctest.Wait()
		if c.config.Folder.Verify(policy.Blocking()) == nil {
			t.Error("repaired within 4 seconds, want 5")
		}
		time.Sleep(2 * time.Second)
		synctest.Wait()
		c.inForce(t, "after 6 seconds", policy.Blocking())
	})
}

func TestRunUsesARealTimerByDefault(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := newComputer(t, "")
		attempts := make(chan time.Time, 100)
		c.config.Connect = func() (*server.Client, error) {
			attempts <- time.Now()
			return failToConnect()
		}
		stop := c.start(t)

		first, second, third := <-attempts, <-attempts, <-attempts
		if d := second.Sub(first); d < 4*time.Second || d > 5*time.Second {
			t.Errorf("first retry after %v, want 4s to 5s", d)
		}
		if d := third.Sub(second); d < 8*time.Second || d > 10*time.Second {
			t.Errorf("second retry after %v, want 8s to 10s", d)
		}
		stop()
	})
}
