package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
	"connector-agent/internal/state"
	"connector-agent/internal/system"
)

const (
	enrollmentKey  = "test-enrollment-key-0123456789abcdef"
	policyContents = "contents-of-a-policy"

	settingsFile = "etc/connector-agent/settings.json"
	policyFolder = "etc/codex"
	stateFile    = "var/lib/connector-agent/state.json"
	lockFile     = "var/lib/connector-agent/connector-agent.lock"
)

var (
	storedCredential = strings.Repeat("existing", 5) + "abc"
	issuedCredential = strings.Repeat("enrolled", 5) + "abc"
	testMachineID    = strings.Repeat("0123456789abcdef", 4)
)

// computer is a folder that stands in for a whole computer through --root.
type computer struct{ root string }

func newComputer(t *testing.T) computer {
	t.Helper()
	identify(t, func(string) (string, error) { return testMachineID, nil })
	return computer{root: t.TempDir()}
}

func identify(t *testing.T, replacement func(root string) (string, error)) {
	t.Helper()
	original := machineID
	t.Cleanup(func() { machineID = original })
	machineID = replacement
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func (c computer) path(name string) string {
	return filepath.Join(c.root, filepath.FromSlash(name))
}

func (c computer) put(t *testing.T, name, text string, mode os.FileMode) {
	t.Helper()
	must(t, os.MkdirAll(filepath.Dir(c.path(name)), 0o755))
	must(t, os.WriteFile(c.path(name), []byte(text), mode))
}

func (c computer) install(t *testing.T, serverURL string) {
	t.Helper()
	raw, err := json.Marshal(map[string]string{"serverUrl": serverURL, "enrollmentKey": enrollmentKey})
	must(t, err)
	c.put(t, settingsFile, string(raw), 0o600)
}

func (c computer) save(t *testing.T, s state.State) {
	t.Helper()
	must(t, state.Save(c.path(stateFile), s))
}

func (c computer) lock(t *testing.T) (release func()) {
	t.Helper()
	release, err := system.Lock(c.path(lockFile))
	must(t, err)
	return release
}

func (c computer) verify(p policy.Policy) error {
	return folder.New(c.path("etc"), "codex").Verify(p)
}

func (c computer) expectInForce(t *testing.T, p policy.Policy) {
	t.Helper()
	if err := c.verify(p); err != nil {
		t.Errorf("policy %d is not in force: %v", p.Version, err)
	}
}

func testPolicy(version int) policy.Policy {
	contents := "# " + policyContents + "\n"
	return policy.Policy{
		Version: version,
		Digest:  fmt.Sprintf("%x", sha256.Sum256([]byte(fmt.Sprint(version, contents)))),
		Files:   []policy.File{{Path: "requirements.toml", Contents: contents}},
	}
}

func unreachableURL() string {
	closed := httptest.NewServer(http.NotFoundHandler())
	closed.Close()
	return closed.URL
}

// tree describes everything at and below top, so that two calls show any change between them.
func tree(t *testing.T, top string) map[string]string {
	t.Helper()
	entries := map[string]string{}
	must(t, filepath.WalkDir(top, func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		text := info.Mode().String() + " " + info.ModTime().String()
		if info.Mode().IsRegular() {
			contents, err := os.ReadFile(name)
			if err != nil {
				return err
			}
			text += " " + string(contents)
		}
		entries[name] = text
		return nil
	}))
	return entries
}

func expectUnchanged(t *testing.T, top string, before map[string]string) {
	t.Helper()
	after := tree(t, top)
	for name, text := range after {
		if was, existed := before[name]; !existed {
			t.Errorf("%s was created", name)
		} else if was != text {
			t.Errorf("%s changed\n got: %q\nwant: %q", name, text, was)
		}
	}
	for name := range before {
		if _, exists := after[name]; !exists {
			t.Errorf("%s was removed", name)
		}
	}
}

func exists(t *testing.T, path string) bool {
	t.Helper()
	_, err := os.Lstat(path)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		t.Fatal(err)
	}
	return err == nil
}
