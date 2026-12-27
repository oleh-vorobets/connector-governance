package state_test

import (
	"os"
	"path/filepath"
	"testing"

	"connector-agent/internal/policy"
	"connector-agent/internal/state"
)

func TestSaveThenLoadGivesTheSameState(t *testing.T) {
	full := fullState()
	tests := []struct {
		name  string
		state state.State
	}{
		{"every field", full},
		{"nothing", state.State{}},
		{"only a credential", state.State{Credential: credential}},
		{"only an applied policy", state.State{Policy: full.Policy}},
		{"only a pending policy", state.State{Pending: full.Pending}},
		{"only a check-in", state.State{LastCheckIn: full.LastCheckIn}},
		{"only a repair", state.State{RestoredAt: full.RestoredAt}},
		{"policy version 0", state.State{Policy: policyWith(0, appliedContents)}},
		{"several files with special characters", state.State{Policy: &policy.Policy{
			Version: 2,
			Files: []policy.File{
				{Path: "rules/apps.rules", Contents: "a < b && \"c\" > 'd'\r\n\tшлях C:\\x\n"},
				{Path: "requirements.toml", Contents: "[features]\napps = false\n"},
			},
		}}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assertLoads(t, savedFile(t, tt.state), tt.state)
		})
	}
}

func TestSaveReplacesTheEarlierState(t *testing.T) {
	path := savedFile(t, fullState())
	next := state.State{Policy: policyWith(15, "next")}
	save(t, path, next)
	assertLoads(t, path, next)
}

func TestSaveCreatesPrivateParentFolders(t *testing.T) {
	outer := filepath.Join(t.TempDir(), "outer")
	inner := filepath.Join(outer, "inner")
	path := filepath.Join(inner, "state.json")
	save(t, path, fullState())

	assertMode(t, outer, os.ModeDir|0o700)
	assertMode(t, inner, os.ModeDir|0o700)
	assertMode(t, path, 0o600)
}

func TestSaveMakesAnExistingReadableFilePrivate(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	if err := os.WriteFile(path, []byte("{}"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, 0o644); err != nil {
		t.Fatal(err)
	}
	save(t, path, fullState())

	assertMode(t, path, 0o600)
	assertLoads(t, path, fullState())
}

func TestSaveReplacesALinkAndLeavesItsTarget(t *testing.T) {
	target := filepath.Join(t.TempDir(), "target")
	if err := os.WriteFile(target, []byte("untouched"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(target, 0o644); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(t.TempDir(), "state.json")
	if err := os.Symlink(target, path); err != nil {
		t.Fatal(err)
	}
	save(t, path, fullState())

	assertMode(t, path, 0o600)
	assertLoads(t, path, fullState())
	assertMode(t, target, 0o644)
	contents, err := os.ReadFile(target)
	if err != nil {
		t.Fatal(err)
	}
	if string(contents) != "untouched" {
		t.Errorf("the link's target now holds %d other bytes", len(contents))
	}
}

func TestSaveLeavesNoTemporaryFiles(t *testing.T) {
	path := savedFile(t, fullState())
	save(t, path, fullState())

	entries, err := os.ReadDir(filepath.Dir(path))
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != "state.json" {
		t.Errorf("the folder holds %v, want only state.json", entries)
	}
}

func TestSaveFailsWhenTheParentIsAFile(t *testing.T) {
	parent := filepath.Join(t.TempDir(), "parent")
	if err := os.WriteFile(parent, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	err := state.Save(filepath.Join(parent, "state.json"), fullState())
	if err == nil {
		t.Fatal("Save succeeded, want an error")
	}
	assertNoSecrets(t, err)
}
