package enforcer_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"connector-agent/internal/enforcer"
	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
	"connector-agent/internal/server"
	"connector-agent/internal/state"
)

const enrollmentKey = "test-enrollment-key-0123456789abcdef"

var identity = server.Identity{
	MachineID:    strings.Repeat("0123456789abcdef", 4),
	Name:         "TRN-LT-0142",
	Platform:     "linux",
	AgentVersion: "0.1.0",
}

type computer struct {
	etc    string
	config enforcer.Config
}

func newComputer(t *testing.T, serverURL string) *computer {
	t.Helper()
	root := t.TempDir()
	etc := filepath.Join(root, "etc")
	stateDir := filepath.Join(root, "state")
	for _, dir := range []string{etc, stateDir} {
		if err := os.Mkdir(dir, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	return &computer{etc: etc, config: enforcer.Config{
		Folder:    folder.New(etc, "codex"),
		StateFile: filepath.Join(stateDir, "state.json"),
		Connect: func() (*server.Client, error) {
			return server.New(serverURL, enrollmentKey, identity), nil
		},
		Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
	}}
}

func failToConnect() (*server.Client, error) {
	return nil, errors.New("settings are missing")
}

func unreachableURL() string {
	closed := httptest.NewServer(http.NotFoundHandler())
	closed.Close()
	return closed.URL
}

func (c *computer) once(t *testing.T) error {
	t.Helper()
	return once(t, enforcer.New(c.config))
}

func once(t *testing.T, e *enforcer.Enforcer) error {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return e.Once(ctx)
}

func (c *computer) mustOnce(t *testing.T) {
	t.Helper()
	if err := c.once(t); err != nil {
		t.Fatalf("Once: %v", err)
	}
}

func (c *computer) path(name string) string {
	return filepath.Join(c.etc, "codex", filepath.FromSlash(name))
}

func (c *computer) writeFile(t *testing.T, name, contents string) {
	t.Helper()
	path := c.path(name)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(contents), 0o644); err != nil {
		t.Fatal(err)
	}
}

func (c *computer) writePolicy(t *testing.T, p policy.Policy) {
	t.Helper()
	if err := c.config.Folder.Write(p); err != nil {
		t.Fatalf("writing policy %d: %v", p.Version, err)
	}
}

// seed leaves the computer as after an earlier run that enrolled and applied p.
func (c *computer) seed(t *testing.T, p policy.Policy) {
	t.Helper()
	c.writePolicy(t, p)
	c.save(t, state.State{Credential: storedCredential, Policy: &p})
}

func (c *computer) save(t *testing.T, s state.State) {
	t.Helper()
	if err := state.Save(c.config.StateFile, s); err != nil {
		t.Fatalf("saving state: %v", err)
	}
}

func (c *computer) load(t *testing.T) state.State {
	t.Helper()
	s, err := state.Load(c.config.StateFile)
	if err != nil {
		t.Fatalf("loading state: %v", err)
	}
	return s
}

// inForce uses Errorf so that server handlers can call it too.
func (c *computer) inForce(t *testing.T, when string, p policy.Policy) {
	t.Helper()
	if err := c.config.Folder.Verify(p); err != nil {
		t.Errorf("%s: policy %d is not in force: %v", when, p.Version, err)
	}
}

func (c *computer) missing(t *testing.T, name string) {
	t.Helper()
	if _, err := os.Lstat(c.path(name)); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("%s still exists (Lstat error: %v)", name, err)
	}
}

func expectStored(t *testing.T, s state.State, p policy.Policy) {
	t.Helper()
	if s.Policy == nil || !reflect.DeepEqual(*s.Policy, p) {
		t.Errorf("stored policy = %+v, want %+v", s.Policy, p)
	}
	if s.Pending != nil {
		t.Errorf("stored pending policy = %+v, want nil", s.Pending)
	}
}

func expectRecent(t *testing.T, name string, got *time.Time, since time.Time) {
	t.Helper()
	if got == nil {
		t.Fatalf("%s is null, want a time", name)
	}
	if got.Before(since.Add(-time.Second)) || got.After(time.Now().Add(time.Second)) {
		t.Errorf("%s = %v, want a time since %v", name, got, since)
	}
}

func eventually(t *testing.T, what string, done func() bool) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for !done() {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting until %s", what)
		}
		time.Sleep(5 * time.Millisecond)
	}
}
