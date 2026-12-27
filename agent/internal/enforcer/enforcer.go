// Package enforcer keeps the policy in force: it blocks first, checks in, applies, and repairs.
package enforcer

import (
	"context"
	"errors"
	"log/slog"
	"math/rand/v2"
	"sync"
	"time"

	"connector-agent/internal/folder"
	"connector-agent/internal/server"
	"connector-agent/internal/state"
)

const defaultRepairEvery = 5 * time.Second

type Config struct {
	Folder    folder.Folder
	StateFile string
	// Connect is called on each attempt until it succeeds.
	Connect func() (*server.Client, error)
	Log     *slog.Logger
	// RepairEvery is 5 seconds when zero.
	RepairEvery time.Duration
	// Wait sleeps between check-ins. A real timer when nil.
	Wait func(ctx context.Context, d time.Duration) error
}

type Enforcer struct {
	config Config
	client *server.Client
	// finished ends the wait for the next check-in when a retry completes an update.
	finished chan struct{}

	// mu guards the policy folder and everything below. It is never held during a request.
	mu     sync.Mutex
	stored state.State
	// settled: the agent finished its last write, so a difference is someone else's doing.
	settled bool
	// verified: the files were intact when last looked at.
	verified bool
	failure  string
}

func New(c Config) *Enforcer {
	if c.RepairEvery == 0 {
		c.RepairEvery = defaultRepairEvery
	}
	if c.Wait == nil {
		c.Wait = sleep
	}
	return &Enforcer{config: c, finished: make(chan struct{}, 1)}
}

// Once makes one full pass. It returns nil only when the server's current policy is applied.
func (e *Enforcer) Once(ctx context.Context) error {
	e.start()
	if _, err := e.checkIn(ctx); err != nil {
		return err
	}
	if report := e.report(); report.AppliedVersion == nil || report.Failure != "" {
		return errors.New("the current policy is not applied")
	}
	return nil
}

// Run works until ctx ends.
func (e *Enforcer) Run(ctx context.Context) error {
	e.start()
	var checkIns sync.WaitGroup
	checkIns.Go(func() { e.keepCheckingIn(ctx) })
	defer checkIns.Wait()

	ticker := time.NewTicker(e.config.RepairEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
			e.mu.Lock()
			e.keep()
			e.mu.Unlock()
		}
	}
}

func (e *Enforcer) keepCheckingIn(ctx context.Context) {
	failures := 0
	for ctx.Err() == nil {
		seconds, err := e.checkIn(ctx)
		wait := CheckInWait(seconds)
		if err != nil {
			failures++
			wait = RetryWait(failures, rand.Float64())
			if ctx.Err() == nil {
				e.config.Log.Warn("check-in failed", "error", err, "retryIn", wait.Round(time.Second))
			}
		} else {
			failures = 0
		}
		e.pause(ctx, wait)
	}
}

func (e *Enforcer) pause(ctx context.Context, wait time.Duration) {
	waiting, stop := context.WithCancel(ctx)
	defer stop()
	go func() {
		select {
		case <-e.finished:
			stop()
		case <-waiting.Done():
		}
	}()
	e.config.Wait(waiting, wait)
}
