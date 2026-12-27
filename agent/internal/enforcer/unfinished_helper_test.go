package enforcer_test

import (
	"fmt"
	"os"
	"path"
	"reflect"
	"testing"

	"connector-agent/internal/policy"
)

var (
	versionOne = requirementsFirst(1, "one", policy.File{Path: "rules/old.rules", Contents: "old"})
	versionTwo = requirementsFirst(2, "two",
		policy.File{Path: "rules/blocked.rules", Contents: "blocked"},
		policy.File{Path: "rules/new.rules", Contents: "new"})
)

func requirementsFirst(version int, contents string, others ...policy.File) policy.Policy {
	p := policy.Policy{Version: version, Files: append([]policy.File{requirements(contents)}, others...)}
	p.Digest = digestOf(p)
	return p
}

// block makes the file at this index of a policy unwritable, with a folder where the agent prepares it.
func (c *computer) block(t *testing.T, name string, index int) (unblock func()) {
	t.Helper()
	folder := path.Join(path.Dir(name), fmt.Sprintf(".connector-agent-%d.tmp", index))
	c.writeFile(t, folder+"/theirs.txt", "theirs")
	return func() {
		if err := os.RemoveAll(c.path(folder)); err != nil {
			t.Error(err)
		}
	}
}

// halfUpdated is a computer with version 1 whose update to version 2 lacks one file until unblock.
func halfUpdated(t *testing.T) (s *fakeServer, c *computer, unblock func()) {
	t.Helper()
	s = newFakeServer(t)
	s.offer(versionTwo)
	c = newComputer(t, s.url)
	c.seed(t, versionOne)
	unblock = c.block(t, "rules/blocked.rules", 1)
	if err := c.once(t); err == nil {
		t.Error("Once returned nil although a file is missing")
	}
	return s, c, unblock
}

func (c *computer) expectFile(t *testing.T, when, name, want string) {
	t.Helper()
	if got, err := os.ReadFile(c.path(name)); err != nil || string(got) != want {
		t.Errorf("%s: %s holds %q (%v), want %q", when, name, got, err, want)
	}
}

// expectUnfinished checks the state of a computer on its way from applied to version 2.
func (c *computer) expectUnfinished(t *testing.T, when string, applied *policy.Policy) {
	t.Helper()
	c.expectFile(t, when, "requirements.toml", "two")
	stored := c.load(t)
	if !reflect.DeepEqual(stored.Policy, applied) {
		t.Errorf("%s: stored policy = %+v, want %+v", when, stored.Policy, applied)
	}
	if !reflect.DeepEqual(stored.Pending, &versionTwo) {
		t.Errorf("%s: stored pending policy = %+v, want version 2", when, stored.Pending)
	}
	if stored.RestoredAt != nil {
		t.Errorf("%s: stored RestoredAt = %v, want nil", when, stored.RestoredAt)
	}
}

func (c *computer) expectFinished(t *testing.T, when string) {
	t.Helper()
	c.inForce(t, when, versionTwo)
	c.missing(t, "rules/old.rules")
	stored := c.load(t)
	expectStored(t, stored, versionTwo)
	if stored.RestoredAt != nil {
		t.Errorf("%s: stored RestoredAt = %v, want nil", when, stored.RestoredAt)
	}
}

func (s *fakeServer) last(t *testing.T) checkIn {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.checkIns) == 0 {
		t.Fatal("the agent never checked in")
	}
	return s.checkIns[len(s.checkIns)-1]
}
