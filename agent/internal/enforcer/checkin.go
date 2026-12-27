package enforcer

import (
	"context"
	"errors"
	"time"

	"connector-agent/internal/server"
)

// maxRounds ends a pass with a server that sends something new after every report.
const maxRounds = 5

// checkIn asks for the policy, applies it, and reports the outcome right away.
// It returns how many seconds the server wants until the next one.
func (e *Enforcer) checkIn(ctx context.Context) (int, error) {
	if e.client == nil {
		client, err := e.config.Connect()
		if err != nil {
			return 0, err
		}
		e.client = client
	}
	seconds := 0
	for round := range maxRounds {
		sent := e.report()
		answer, err := e.exchange(ctx, sent)
		if err != nil && round > 0 {
			e.config.Log.Warn("could not report the applied policy", "error", err)
			break
		}
		if err != nil {
			return 0, err
		}
		seconds = answer.CheckInSeconds
		e.take(answer)
		if sameOutcome(sent, e.report()) {
			break
		}
	}
	return seconds, nil
}

// exchange enrolls when there is no credential, or once when the server no longer knows it.
func (e *Enforcer) exchange(ctx context.Context, report server.Report) (server.Answer, error) {
	e.mu.Lock()
	credential := e.stored.Credential
	e.mu.Unlock()
	if credential != "" {
		answer, err := e.client.CheckIn(ctx, credential, report)
		if !errors.Is(err, server.ErrUnauthorized) {
			return answer, err
		}
		e.config.Log.Info("the server does not know this computer's credential, enrolling again")
	}
	credential, err := e.client.Enroll(ctx)
	if err != nil {
		return server.Answer{}, err
	}
	e.mu.Lock()
	e.stored.Credential = credential
	e.save()
	e.mu.Unlock()
	e.config.Log.Info("enrolled")
	return e.client.CheckIn(ctx, credential, report)
}

func (e *Enforcer) take(answer server.Answer) {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := timestamp()
	e.stored.LastCheckIn = &now
	if answer.Policy == nil {
		// The server has nothing newer, so an earlier refusal no longer matters.
		e.failure = ""
		e.save()
		return
	}
	e.applyRaw(answer.Policy)
}

func (e *Enforcer) report() server.Report {
	e.mu.Lock()
	defer e.mu.Unlock()
	report := server.Report{Failure: e.failure, RestoredAt: e.stored.RestoredAt}
	// Without a digest the server cannot tell which files these are, so it must send the policy again.
	if e.verified && e.stored.Policy != nil && e.stored.Policy.Digest != "" {
		version := e.stored.Policy.Version
		report.AppliedVersion = &version
		report.AppliedDigest = e.stored.Policy.Digest
	}
	if !e.verified && report.Failure == "" {
		report.Failure = writeFailed
	}
	return report
}

func sameOutcome(a, b server.Report) bool {
	if (a.AppliedVersion == nil) != (b.AppliedVersion == nil) || a.AppliedDigest != b.AppliedDigest || a.Failure != b.Failure {
		return false
	}
	return a.AppliedVersion == nil || *a.AppliedVersion == *b.AppliedVersion
}

// timestamp has the precision that survives the protocol and the state file.
func timestamp() time.Time {
	return time.Now().UTC().Truncate(time.Millisecond)
}
