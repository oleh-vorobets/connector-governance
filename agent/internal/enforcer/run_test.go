package enforcer_test

import (
	"net/http"
	"sync/atomic"
	"testing"
	"time"

	"connector-agent/internal/server"
)

func serverError(int) (int, any) {
	return http.StatusInternalServerError, map[string]any{"message": "Internal server error"}
}

func TestRunWaitsAsLongAsTheServerAsks(t *testing.T) {
	for _, tc := range []struct {
		name    string
		seconds int
		want    time.Duration
	}{
		{"in range", 60, 60 * time.Second},
		{"too short", 1, 5 * time.Second},
		{"too long", 99999, 3600 * time.Second},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			s.offer(testPolicy(1, "one"))
			s.set(func() { s.seconds = tc.seconds })
			c := newComputer(t, s.url)
			w := c.steerWaits()
			c.start(t)

			w.expectNext(t, tc.want, tc.want)
			w.proceed(t)
			w.expectNext(t, tc.want, tc.want)
			s.received(t, 3)
		})
	}
}

func TestRunWaitsLongerAfterEachFailureUntilASuccess(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(1, "one")
	s.offer(p)
	s.answerWith(serverError)
	c := newComputer(t, s.url)
	c.seed(t, p)
	w := c.steerWaits()
	c.start(t)

	w.expectNext(t, 4*time.Second, 5*time.Second)
	w.proceed(t)
	w.expectNext(t, 8*time.Second, 10*time.Second)
	w.proceed(t)
	w.expectNext(t, 16*time.Second, 20*time.Second)

	s.answerWith(nil)
	w.proceed(t)
	w.expectNext(t, 60*time.Second, 60*time.Second)

	s.answerWith(serverError)
	w.proceed(t)
	w.expectNext(t, 4*time.Second, 5*time.Second)
	c.inForce(t, "after failures", p)
}

func TestRunKeepsTryingToConnect(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(1, "one")
	s.offer(p)
	c := newComputer(t, s.url)
	connect := c.config.Connect
	var attempts atomic.Int32
	c.config.Connect = func() (*server.Client, error) {
		if attempts.Add(1) <= 2 {
			return failToConnect()
		}
		return connect()
	}
	w := c.steerWaits()
	c.start(t)

	w.expectNext(t, 4*time.Second, 5*time.Second)
	w.proceed(t)
	w.expectNext(t, 8*time.Second, 10*time.Second)
	w.proceed(t)
	w.expectNext(t, 60*time.Second, 60*time.Second)
	c.inForce(t, "after connecting", p)
	w.proceed(t)
	w.next(t)
	if got := attempts.Load(); got != 3 {
		t.Errorf("Connect was called %d times, want 3: not again after it succeeded", got)
	}
}

func TestRunStopsWhenTheContextEnds(t *testing.T) {
	t.Run("while waiting", func(t *testing.T) {
		s := newFakeServer(t)
		s.offer(testPolicy(1, "one"))
		c := newComputer(t, s.url)
		w := c.steerWaits()
		stop := c.start(t)
		w.next(t)
		stop()
	})
	t.Run("while a request hangs", func(t *testing.T) {
		s := newFakeServer(t)
		arrived := s.hang(t)
		c := newComputer(t, s.url)
		stop := c.start(t)
		await(t, "a request", arrived)
		stop()
	})
}
