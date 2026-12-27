package main

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"connector-agent/internal/policy"
	"connector-agent/internal/system"
)

func TestOnceEnrollsAndAppliesThePolicy(t *testing.T) {
	for _, tt := range []struct {
		name string
		args func(root string) []string
	}{
		{"once --root X", func(root string) []string { return []string{"once", "--root", root} }},
		{"once --root=X", func(root string) []string { return []string{"once", "--root=" + root} }},
		{"--root X once", func(root string) []string { return []string{"--root", root, "once"} }},
		{"--root=X once", func(root string) []string { return []string{"--root=" + root, "once"} }},
	} {
		t.Run(tt.name, func(t *testing.T) {
			s := newFakeServer(t, testPolicy(14))
			c := newComputer(t)
			c.install(t, s.url)

			command(t, tt.args(c.root)...).expectCode(t, 0)

			s.enrolled(t, 1)
			c.expectInForce(t, testPolicy(14))
			status := command(t, "status", "--root", c.root)
			if !strings.HasPrefix(status.stdout, "Applied version: 14\n") {
				t.Errorf("status after once = %q, want version 14", status.stdout)
			}
		})
	}
}

func TestOnceWritesOnlyUnderTheRoot(t *testing.T) {
	s := newFakeServer(t, testPolicy(14))
	c := newComputer(t)
	parent := c.root
	c.root = filepath.Join(parent, "x")
	c.install(t, s.url)
	workingFolder := t.TempDir()
	t.Chdir(workingFolder)

	paths := system.PathsFor(runtime.GOOS, os.Getenv("ProgramData"), "")
	existed := map[string]bool{}
	for _, path := range []string{
		filepath.Dir(paths.Settings),
		filepath.Dir(paths.State),
		filepath.Join(paths.PolicyBase, paths.PolicyName),
	} {
		existed[path] = exists(t, path)
	}

	command(t, "once", "--root", c.root).expectCode(t, 0)

	c.expectInForce(t, testPolicy(14))
	for path, before := range existed {
		if exists(t, path) != before {
			t.Errorf("%s exists: %t, want %t as before", path, !before, before)
		}
	}
	for folder, want := range map[string]int{parent: 1, workingFolder: 0} {
		entries, err := os.ReadDir(folder)
		must(t, err)
		if len(entries) != want {
			t.Errorf("%s holds %v, want %d entries", folder, entries, want)
		}
	}
}

func TestOnceBlocksWhenItCannotReachAServer(t *testing.T) {
	for _, tt := range []struct {
		name    string
		prepare func(t *testing.T, c computer)
	}{
		{"server unreachable", func(t *testing.T, c computer) { c.install(t, unreachableURL()) }},
		{"settings missing", func(*testing.T, computer) {}},
		{"settings refused", func(t *testing.T, c computer) { c.install(t, "http://example.com") }},
	} {
		t.Run(tt.name, func(t *testing.T) {
			c := newComputer(t)
			tt.prepare(t, c)

			command(t, "once", "--root", c.root).expectCode(t, 1)

			c.expectInForce(t, policy.Blocking())
		})
	}
}

func TestOnceSendsTheMachineID(t *testing.T) {
	s := newFakeServer(t, testPolicy(14))
	c := newComputer(t)
	c.install(t, s.url)
	want := strings.Repeat("fedcba9876543210", 4)
	var roots []string
	identify(t, func(root string) (string, error) {
		roots = append(roots, root)
		return want, nil
	})

	command(t, "once", "--root", c.root).expectCode(t, 0)

	if got := s.enrolled(t, 1)[0]["machineId"]; got != want {
		t.Errorf("machineId = %v, want %v", got, want)
	}
	for _, root := range roots {
		if root != c.root {
			t.Errorf("machineID was asked about %q, want %q", root, c.root)
		}
	}
}

func TestOnceBlocksWithoutAMachineID(t *testing.T) {
	s := newFakeServer(t, testPolicy(14))
	c := newComputer(t)
	c.install(t, s.url)
	identify(t, func(string) (string, error) { return "", errors.New("no machine id") })

	command(t, "once", "--root", c.root).expectCode(t, 1)

	c.expectInForce(t, policy.Blocking())
}
