package main

import (
	"bytes"
	"context"
	"io"
	"strings"
	"sync"
	"testing"
	"time"

	"connector-agent/internal/policy"
)

const patience = 10 * time.Second

type output struct {
	mu   sync.Mutex
	text bytes.Buffer
}

func (o *output) Write(p []byte) (int, error) {
	o.mu.Lock()
	defer o.mu.Unlock()
	return o.text.Write(p)
}

func (o *output) String() string {
	o.mu.Lock()
	defer o.mu.Unlock()
	return o.text.String()
}

type result struct {
	code           int
	stdout, stderr string
}

func (r result) expectCode(t *testing.T, want int) {
	t.Helper()
	if r.code != want {
		t.Errorf("exit code = %d, want %d\nstdout: %s\nstderr: %s", r.code, want, r.stdout, r.stderr)
	}
}

// session is a command that may still be running.
type session struct {
	cancel   context.CancelFunc
	finished chan struct{}
	result   result
}

func start(t *testing.T, args ...string) *session {
	t.Helper()
	return startWith(t, strings.NewReader(""), args...)
}

func startWith(t *testing.T, stdin io.Reader, args ...string) *session {
	t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	s := &session{cancel: cancel, finished: make(chan struct{})}
	go func() {
		defer close(s.finished)
		stdout, stderr := &output{}, &output{}
		code := execute(ctx, args, stdin, stdout, stderr)
		s.result = result{code, stdout.String(), stderr.String()}
	}()
	t.Cleanup(func() {
		cancel()
		select {
		case <-s.finished:
		case <-time.After(patience):
			t.Errorf("%q did not return after its context ended", args)
		}
	})
	return s
}

func (s *session) wait(t *testing.T) result {
	t.Helper()
	select {
	case <-s.finished:
	case <-time.After(patience):
		t.Fatal("the command did not return")
	}
	expectNoSecrets(t, s.result)
	return s.result
}

func (s *session) expectRunning(t *testing.T) {
	t.Helper()
	select {
	case <-s.finished:
		t.Fatalf("the command ended by itself: %+v", s.result)
	case <-time.After(200 * time.Millisecond):
	}
}

func (s *session) stop(t *testing.T) result {
	t.Helper()
	s.cancel()
	return s.wait(t)
}

// command runs to the end and checks the output for secrets, as every test here does.
func command(t *testing.T, args ...string) result {
	t.Helper()
	return start(t, args...).wait(t)
}

func commandWith(t *testing.T, stdin string, args ...string) result {
	t.Helper()
	return startWith(t, strings.NewReader(stdin), args...).wait(t)
}

func expectNoSecrets(t *testing.T, r result) {
	t.Helper()
	blocking, _, _ := strings.Cut(policy.Blocking().Files[0].Contents, "\n")
	for name, secret := range map[string]string{
		"the enrollment key":            enrollmentKey,
		"the stored credential":         storedCredential,
		"the credential from enrolling": issuedCredential,
		"policy contents":               policyContents,
		"the blocking policy":           blocking,
	} {
		if strings.Contains(r.stdout, secret) {
			t.Errorf("stdout contains %s:\n%s", name, r.stdout)
		}
		if strings.Contains(r.stderr, secret) {
			t.Errorf("stderr contains %s:\n%s", name, r.stderr)
		}
	}
}

func eventually(t *testing.T, what string, done func() bool) {
	t.Helper()
	deadline := time.Now().Add(patience)
	for !done() {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting until %s", what)
		}
		time.Sleep(5 * time.Millisecond)
	}
}
