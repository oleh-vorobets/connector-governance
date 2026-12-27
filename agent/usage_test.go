package main

import (
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

func (r result) expectUsage(t *testing.T) {
	t.Helper()
	r.expectCode(t, 2)
	for _, want := range []string{"run", "once", "status", "hook", "--root"} {
		if !regexp.MustCompile(`(?m)^\s+` + want + `\s`).MatchString(r.stderr) {
			t.Errorf("stderr = %q, want usage with a line for %s", r.stderr, want)
		}
	}
}

func TestWrongUsageTouchesNothing(t *testing.T) {
	for _, tt := range []struct {
		name string
		args []string
	}{
		{"no command", nil},
		{"unknown command", []string{"stop"}},
		{"unknown flag after the command", []string{"once", "--verbose"}},
		{"unknown flag before the command", []string{"--verbose", "once"}},
		{"extra argument for once", []string{"once", "now"}},
		{"extra argument for run", []string{"run", "now"}},
		{"extra argument for status", []string{"status", "now"}},
		{"extra argument for hook", []string{"hook", "now"}},
		{"two commands", []string{"once", "status"}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			s := newFakeServer(t, testPolicy(14))
			c := newComputer(t)
			c.install(t, s.url)
			before := tree(t, c.root)

			got := command(t, append([]string{"--root", c.root}, tt.args...)...)

			got.expectUsage(t)
			s.enrolled(t, 0)
			expectUnchanged(t, c.root, before)
		})
	}
}

func TestAnEmptyRootIsRefused(t *testing.T) {
	for _, name := range []string{"run", "once", "status", "hook"} {
		for _, args := range [][]string{
			{name, "--root", ""},
			{name, "--root="},
			{"--root", "", name},
			{"--root=", name},
		} {
			t.Run(strings.Join(args, " "), func(t *testing.T) {
				// Accepted arguments must not reach execute: it would work on the real system paths.
				if _, root, err := parse(args); err == nil {
					t.Fatalf("parse(%q) accepted root %q, want an error", args, root)
				}
				command(t, args...).expectUsage(t)
			})
		}
	}
}

func TestParseReturnsTheRoot(t *testing.T) {
	workingFolder := t.TempDir()
	t.Chdir(workingFolder)
	for _, name := range []string{"run", "once", "status", "hook"} {
		for _, tt := range []struct {
			name string
			args []string
			want string
		}{
			{"without --root", []string{name}, ""},
			{"relative root", []string{name, "--root", "demo"}, filepath.Join(workingFolder, "demo")},
		} {
			t.Run(name+" "+tt.name, func(t *testing.T) {
				gotCommand, root, err := parse(tt.args)
				if err != nil || gotCommand != name || root != tt.want {
					t.Errorf("parse(%q) = %q, %q, %v, want %q, %q, nil", tt.args, gotCommand, root, err, name, tt.want)
				}
			})
		}
	}
}
