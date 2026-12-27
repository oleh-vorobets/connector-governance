package enforcer_test

import (
	"context"
	"net/http"
	"sync"
	"testing"
	"time"

	"connector-agent/internal/enforcer"
)

const patience = 5 * time.Second

// waits stands in for the sleep between check-ins. Run stays paused between
// next and proceed, so a test can change the server in between.
type waits struct {
	asked   chan time.Duration
	release chan struct{}
}

func (c *computer) steerWaits() *waits {
	w := &waits{make(chan time.Duration), make(chan struct{})}
	c.config.Wait = func(ctx context.Context, d time.Duration) error {
		select {
		case w.asked <- d:
		case <-ctx.Done():
			return ctx.Err()
		}
		select {
		case <-w.release:
			return nil
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return w
}

func (w *waits) next(t *testing.T) time.Duration {
	t.Helper()
	select {
	case d := <-w.asked:
		return d
	case <-time.After(patience):
		t.Fatal("Run did not wait for the next check-in")
		return 0
	}
}

func (w *waits) proceed(t *testing.T) {
	t.Helper()
	select {
	case w.release <- struct{}{}:
	case <-time.After(patience):
		t.Fatal("Run is not waiting")
	}
}

func (w *waits) expectNext(t *testing.T, low, high time.Duration) {
	t.Helper()
	if d := w.next(t); d < low || d > high {
		t.Errorf("Run waited %v, want %v to %v", d, low, high)
	}
}

// start runs the enforcer. stop cancels it and expects nil soon after.
func (c *computer) start(t *testing.T) (stop func()) {
	t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- enforcer.New(c.config).Run(ctx) }()
	var once sync.Once
	stop = func() {
		once.Do(func() {
			cancel()
			select {
			case err := <-done:
				if err != nil {
					t.Errorf("Run = %v, want nil after the context ended", err)
				}
			case <-time.After(patience):
				t.Error("Run did not return after the context ended")
			}
		})
	}
	t.Cleanup(stop)
	return stop
}

// hang makes every request wait until its client gives up or the test ends.
func (s *fakeServer) hang(t *testing.T) (arrived <-chan struct{}) {
	t.Helper()
	requests := make(chan struct{}, 100)
	ended := make(chan struct{})
	t.Cleanup(func() { close(ended) })
	s.beforeEach(func(r *http.Request) {
		requests <- struct{}{}
		select {
		case <-r.Context().Done():
		case <-ended:
		}
	})
	return requests
}

func await(t *testing.T, what string, happened <-chan struct{}) {
	t.Helper()
	select {
	case <-happened:
	case <-time.After(patience):
		t.Fatalf("timed out waiting for %s", what)
	}
}
