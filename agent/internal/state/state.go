// Package state keeps what the agent must remember between runs.
package state

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"time"

	"connector-agent/internal/osfile"
	"connector-agent/internal/policy"
)

const temporaryName = ".state.connector-agent.tmp"

type State struct {
	Credential string         `json:"credential,omitempty"`
	Policy     *policy.Policy `json:"policy,omitempty"`
	Pending    *policy.Policy `json:"pending,omitempty"`
	// Unfinished is what is on disk while Pending has its requirements.toml in place but not every file.
	Unfinished  *policy.Policy `json:"unfinished,omitempty"`
	LastCheckIn *time.Time     `json:"lastCheckIn,omitempty"`
	RestoredAt  *time.Time     `json:"restoredAt,omitempty"`
}

// Load returns an empty State for a missing file, and an empty State with an error for a damaged one.
func Load(path string) (State, error) {
	info, err := os.Lstat(path)
	if errors.Is(err, fs.ErrNotExist) {
		return State{}, nil
	}
	if err != nil {
		return State{}, fmt.Errorf("reading state: %w", err)
	}
	if !info.Mode().IsRegular() || !osfile.Trusted(info) {
		return State{}, fmt.Errorf("%s is not a file that only the agent can write", path)
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return State{}, fmt.Errorf("reading state: %w", err)
	}
	var loaded *State
	if json.Unmarshal(raw, &loaded) != nil || loaded == nil {
		return State{}, fmt.Errorf("%s is damaged", path)
	}
	for _, stored := range []*policy.Policy{loaded.Policy, loaded.Pending, loaded.Unfinished} {
		if stored == nil {
			continue
		}
		if err := stored.Validate(); err != nil {
			return State{}, fmt.Errorf("%s is damaged: %w", path, err)
		}
	}
	return *loaded, nil
}

func Save(path string, s State) error {
	raw, err := json.Marshal(s)
	if err != nil {
		return fmt.Errorf("saving state: %w", err)
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return fmt.Errorf("saving state: %w", err)
	}
	root, err := os.OpenRoot(filepath.Dir(path))
	if err != nil {
		return fmt.Errorf("saving state: %w", err)
	}
	defer root.Close()
	if err := osfile.WriteNew(root, temporaryName, raw, 0o600); err != nil {
		return fmt.Errorf("saving state: %w", err)
	}
	if err := root.Rename(temporaryName, filepath.Base(path)); err != nil {
		return fmt.Errorf("saving state: %w", err)
	}
	return nil
}
