package enforcer_test

import (
	"net/http"
	"testing"

	"connector-agent/internal/state"
)

func TestOnceEnrollsWithoutACredential(t *testing.T) {
	s := newFakeServer(t)
	s.offer(testPolicy(1, "one"))
	c := newComputer(t, s.url)
	s.answerWith(func(int) (int, any) {
		stored, err := state.Load(c.config.StateFile)
		if err != nil || stored.Credential != credential(1) {
			t.Errorf("at check-in the stored credential = %q, %v, want %q", stored.Credential, err, credential(1))
		}
		return 0, nil
	})

	c.mustOnce(t)

	s.enrolled(t, 1)
	for _, sent := range s.received(t, 2) {
		if sent.credential != credential(1) {
			t.Errorf("checked in with %q, want the credential from enrollment", sent.credential)
		}
	}
	if got := c.load(t).Credential; got != credential(1) {
		t.Errorf("stored credential = %q, want %q", got, credential(1))
	}
}

func TestOnceUsesTheStoredCredential(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(1, "one")
	s.offer(p)
	c := newComputer(t, s.url)
	c.seed(t, p)

	c.mustOnce(t)

	s.enrolled(t, 0)
	if got := s.received(t, 1)[0].credential; got != storedCredential {
		t.Errorf("checked in with %q, want the stored credential", got)
	}
}

func TestOnceEnrollsAgainWhenTheCredentialIsUnknown(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(1, "one")
	s.offer(p)
	c := newComputer(t, s.url)
	c.writePolicy(t, p)
	c.save(t, state.State{Credential: credential(50), Policy: &p})

	c.mustOnce(t)

	s.enrolled(t, 1)
	sent := s.received(t, 2)
	if sent[0].credential != credential(50) || sent[1].credential != credential(1) {
		t.Errorf("checked in with %q then %q, want the stored one then the new one",
			sent[0].credential, sent[1].credential)
	}
	if got := c.load(t).Credential; got != credential(1) {
		t.Errorf("stored credential = %q, want %q", got, credential(1))
	}
}

func TestOnceGivesUpWhenTheNewCredentialIsRefused(t *testing.T) {
	for _, tc := range []struct {
		name   string
		stored string
	}{
		{"without a credential", ""},
		{"with a stored credential", storedCredential},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := newFakeServer(t)
			s.answerWith(func(int) (int, any) {
				return http.StatusUnauthorized, map[string]any{"message": "Unauthorized"}
			})
			c := newComputer(t, s.url)
			p := testPolicy(1, "one")
			c.writePolicy(t, p)
			c.save(t, state.State{Credential: tc.stored, Policy: &p})

			if err := c.once(t); err == nil {
				t.Error("Once returned nil although every check-in was refused")
			}
			s.mu.Lock()
			defer s.mu.Unlock()
			if s.enrollments < 1 || s.enrollments > 2 {
				t.Errorf("enrollments = %d, want 1 or 2", s.enrollments)
			}
		})
	}
}
