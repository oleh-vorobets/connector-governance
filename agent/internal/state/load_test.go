package state_test

import (
	"bytes"
	"os"
	"path/filepath"
	"reflect"
	"testing"

	"connector-agent/internal/state"
)

func assertDamaged(t *testing.T, path string) {
	t.Helper()
	got, err := state.Load(path)
	if err == nil {
		t.Fatal("Load accepted the file, want an error")
	}
	if !reflect.DeepEqual(got, state.State{}) {
		t.Errorf("Load = %+v, want the zero State", got)
	}
	assertNoSecrets(t, err)
}

func readFile(t *testing.T, path string) []byte {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func overwrite(t *testing.T, path string, data []byte) {
	t.Helper()
	if err := os.WriteFile(path, data, 0o600); err != nil {
		t.Fatal(err)
	}
}

func TestLoadMissingFileGivesTheZeroState(t *testing.T) {
	folder := t.TempDir()
	for _, name := range []string{"state.json", "missing-folder/state.json"} {
		t.Run(name, func(t *testing.T) {
			got, err := state.Load(filepath.Join(folder, name))
			if err != nil {
				t.Fatalf("Load: %v", err)
			}
			if !reflect.DeepEqual(got, state.State{}) {
				t.Errorf("Load = %+v, want the zero State", got)
			}
		})
	}
}

func TestLoadDamagedContents(t *testing.T) {
	tests := []struct{ name, contents string }{
		{"empty file", ""},
		{"null", "null"},
		{"not JSON", credential},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			path := savedFile(t, fullState())
			overwrite(t, path, []byte(tt.contents))
			assertDamaged(t, path)
		})
	}
}

func TestLoadTruncatedFile(t *testing.T) {
	path := savedFile(t, fullState())
	data := bytes.TrimSpace(readFile(t, path))
	for _, length := range []int{1, len(data) / 2, len(data) - 1} {
		overwrite(t, path, data[:length])
		assertDamaged(t, path)
	}
}

func TestLoadInvalidStoredPolicyDropsEverything(t *testing.T) {
	onlyPolicy := fullState()
	onlyPolicy.Pending = nil
	onlyPending := fullState()
	onlyPending.Policy = nil

	tests := []struct {
		name     string
		saved    state.State
		old, new string
	}{
		{"applied policy without requirements.toml", onlyPolicy, "requirements.toml", "other.toml"},
		{"pending policy without requirements.toml", onlyPending, "requirements.toml", "other.toml"},
		{"applied policy with a blank requirements.toml", fullState(), appliedContents, ""},
		{"pending policy with a blank requirements.toml", fullState(), pendingContents, ""},
		{"applied policy with a malformed digest", fullState(), fullState().Policy.Digest, "0d"},
		{"pending policy with a malformed digest", fullState(), fullState().Pending.Digest, "0e"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			path := savedFile(t, tt.saved)
			data := readFile(t, path)
			if count := bytes.Count(data, []byte(tt.old)); count != 1 {
				t.Fatalf("the saved file holds %q %d times, want once", tt.old, count)
			}
			overwrite(t, path, bytes.Replace(data, []byte(tt.old), []byte(tt.new), 1))
			assertDamaged(t, path)
		})
	}
}

func TestLoadRefusesFileOthersCanWrite(t *testing.T) {
	for _, mode := range []os.FileMode{0o666, 0o620, 0o602} {
		t.Run(mode.String(), func(t *testing.T) {
			path := savedFile(t, fullState())
			if err := os.Chmod(path, mode); err != nil {
				t.Fatal(err)
			}
			assertDamaged(t, path)
		})
	}
}

func TestLoadRefusesFileOfAnotherOwner(t *testing.T) {
	if os.Geteuid() != 0 {
		t.Skip("only root can change the owner of a file")
	}
	path := savedFile(t, fullState())
	if err := os.Chown(path, 12345, -1); err != nil {
		t.Fatal(err)
	}
	assertDamaged(t, path)
}

func TestLoadRefusesALinkToAGoodFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	if err := os.Symlink(savedFile(t, fullState()), path); err != nil {
		t.Fatal(err)
	}
	assertDamaged(t, path)
}

func TestLoadRefusesAFolder(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	if err := os.Mkdir(path, 0o700); err != nil {
		t.Fatal(err)
	}
	assertDamaged(t, path)
}
