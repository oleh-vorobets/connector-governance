package system_test

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"

	"connector-agent/internal/system"
)

const lockForParent = "CONNECTOR_AGENT_TEST_LOCK"

// TestMain lets the test binary act as a second process that takes a lock.
func TestMain(m *testing.M) {
	if path := os.Getenv(lockForParent); path != "" {
		release, err := system.Lock(path)
		switch {
		case err == nil:
			fmt.Println("locked")
			defer release()
		case errors.Is(err, system.ErrLocked):
			fmt.Println("already locked")
		default:
			fmt.Println(err)
		}
		io.Copy(io.Discard, os.Stdin)
		return
	}
	os.Exit(m.Run())
}

// lockElsewhere tries the lock in another process, which stays alive until kill.
func lockElsewhere(t *testing.T, path string) (answer string, kill func()) {
	t.Helper()
	executable, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	child := exec.Command(executable)
	child.Env = append(os.Environ(), lockForParent+"="+path)
	if _, err := child.StdinPipe(); err != nil {
		t.Fatal(err)
	}
	stdout, err := child.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := child.Start(); err != nil {
		t.Fatal(err)
	}
	kill = sync.OnceFunc(func() {
		child.Process.Kill()
		child.Wait()
	})
	t.Cleanup(kill)
	answer, err = bufio.NewReader(stdout).ReadString('\n')
	if err != nil {
		t.Fatalf("the other process gave no answer: %v", err)
	}
	return strings.TrimSpace(answer), kill
}

func lockPath(t *testing.T) string {
	t.Helper()
	return filepath.Join(t.TempDir(), "connector-agent.lock")
}

func lock(t *testing.T, path string) (release func()) {
	t.Helper()
	release, err := system.Lock(path)
	if err != nil {
		t.Fatalf("Lock: %v", err)
	}
	return release
}

func expectLocked(t *testing.T, path string) {
	t.Helper()
	if _, err := system.Lock(path); !errors.Is(err, system.ErrLocked) {
		t.Errorf("Lock = %v, want ErrLocked", err)
	}
}

func TestLockHasOneHolderInAProcess(t *testing.T) {
	path := lockPath(t)
	release := lock(t, path)
	expectLocked(t, path)
	expectLocked(t, path)
	lock(t, lockPath(t))()

	release()
	lock(t, path)()
}

func TestLockHasOneHolderAmongConcurrentCalls(t *testing.T) {
	path := lockPath(t)
	var holders atomic.Int32
	var calls sync.WaitGroup
	for range 20 {
		calls.Go(func() {
			release, err := system.Lock(path)
			if err == nil {
				holders.Add(1)
				t.Cleanup(release)
			} else if !errors.Is(err, system.ErrLocked) {
				t.Errorf("Lock = %v, want ErrLocked", err)
			}
		})
	}
	calls.Wait()
	if got := holders.Load(); got != 1 {
		t.Errorf("%d calls hold the lock, want 1", got)
	}
}

func TestLockKeepsOtherProcessesOut(t *testing.T) {
	path := lockPath(t)
	release := lock(t, path)
	// With some kinds of file lock, a refused attempt in the same process releases the first one.
	expectLocked(t, path)
	if answer, _ := lockElsewhere(t, path); answer != "already locked" {
		t.Errorf("another process: %s, want already locked", answer)
	}

	release()
	if answer, _ := lockElsewhere(t, path); answer != "locked" {
		t.Errorf("another process after release: %s, want locked", answer)
	}
}

func TestLockEndsWithItsProcess(t *testing.T) {
	path := lockPath(t)
	answer, kill := lockElsewhere(t, path)
	if answer != "locked" {
		t.Fatalf("another process: %s, want locked", answer)
	}
	expectLocked(t, path)

	kill()
	lock(t, path)()
}

func TestLockIgnoresALeftoverFile(t *testing.T) {
	for name, contents := range map[string]string{"empty": "", "with a process id": "1\n"} {
		t.Run(name, func(t *testing.T) {
			path := lockPath(t)
			if err := os.WriteFile(path, []byte(contents), 0o600); err != nil {
				t.Fatal(err)
			}
			defer lock(t, path)()
			expectLocked(t, path)
		})
	}
}

func TestLockCreatesMissingFolders(t *testing.T) {
	path := filepath.Join(t.TempDir(), "var", "lib", "connector-agent", "connector-agent.lock")
	defer lock(t, path)()
	expectLocked(t, path)
}
