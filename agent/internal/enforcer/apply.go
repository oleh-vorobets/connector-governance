package enforcer

import (
	"errors"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
	"connector-agent/internal/state"
)

const (
	writeFailed   = "write_failed"
	invalidPolicy = "invalid_policy"
)

// The functions in this file, except start, expect mu to be held.

func (e *Enforcer) start() {
	e.mu.Lock()
	defer e.mu.Unlock()
	stored, err := state.Load(e.config.StateFile)
	if err != nil {
		e.config.Log.Error("starting without a stored policy", "error", err)
	}
	e.stored = stored
	if stored.Pending != nil {
		e.config.Log.Info("finishing an interrupted update", "version", stored.Pending.Version)
		e.finish()
		return
	}
	e.settled = stored.Policy != nil
	e.repair()
}

func (e *Enforcer) inForce() policy.Policy {
	if e.stored.Unfinished != nil {
		return *e.stored.Unfinished
	}
	if e.stored.Policy != nil {
		return *e.stored.Policy
	}
	return policy.Blocking()
}

// keep finishes a pending update, or else repairs the policy in force.
func (e *Enforcer) keep() {
	if e.stored.Pending == nil {
		e.repair()
		return
	}
	e.finish()
	if e.stored.Pending == nil {
		select {
		case e.finished <- struct{}{}:
		default:
		}
	}
}

func (e *Enforcer) repair() {
	found := e.config.Folder.Verify(e.inForce())
	if found == nil {
		e.settled, e.verified = true, true
		return
	}
	if err := e.config.Folder.Write(e.inForce()); err != nil {
		e.verified = false
		e.config.Log.Error("could not write the policy", "error", err)
		return
	}
	e.verified = true
	if e.settled {
		now := timestamp()
		e.stored.RestoredAt = &now
		e.save()
		e.config.Log.Warn("restored the policy files", "found", found)
	}
	e.settled = true
}

func (e *Enforcer) applyRaw(raw []byte) {
	next, err := policy.Parse(raw)
	if err != nil {
		e.failure = invalidPolicy
		e.config.Log.Error("refused a policy", "error", err)
		e.save()
		return
	}
	e.apply(next)
}

func (e *Enforcer) apply(next policy.Policy) {
	earlier := e.stored.Pending
	// Saved first, so that a crash during the update is not mistaken for tampering.
	e.stored.Pending = &next
	if err := state.Save(e.config.StateFile, e.stored); err != nil {
		e.stored.Pending = earlier
		e.fail(next, err)
		return
	}
	e.finish()
}

// finish puts the pending policy in place. It stays pending when only its requirements.toml is.
func (e *Enforcer) finish() {
	next, previous := *e.stored.Pending, e.inForce()
	err := e.config.Folder.Replace(previous, next)
	if err == nil {
		e.stored.Policy, e.stored.Pending, e.stored.Unfinished = &next, nil, nil
		e.failure = ""
		e.settled, e.verified = true, true
		e.save()
		e.config.Log.Info("applied a policy", "version", next.Version)
		return
	}
	if errors.Is(err, folder.ErrUnfinished) {
		left, leftErr := e.config.Folder.Unfinished(previous, next)
		if leftErr != nil {
			left = next
			left.Digest = ""
		}
		e.stored.Unfinished = &left
	}
	if e.stored.Unfinished == nil {
		e.stored.Pending = nil
	}
	e.fail(next, err)
}

func (e *Enforcer) fail(next policy.Policy, err error) {
	e.failure = writeFailed
	if errors.Is(err, policy.ErrInvalid) {
		e.failure = invalidPolicy
	}
	e.config.Log.Error("could not apply a policy", "version", next.Version, "error", err)
	e.settled, e.verified = false, false
	if e.stored.Pending == nil {
		e.repair()
	}
	e.save()
}

func (e *Enforcer) save() {
	if err := state.Save(e.config.StateFile, e.stored); err != nil {
		e.config.Log.Error("could not save the state", "error", err)
	}
}
