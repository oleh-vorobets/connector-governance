package folder_test

import (
	"errors"
	"fmt"
	"os"
	"path"
	"strings"
	"testing"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
)

// blocker is a folder where the agent prepares a file. With something in it, that file cannot be written.
func blocker(file string, index int) string {
	return path.Join(path.Dir(file), fmt.Sprintf(".connector-agent-%d.tmp", index))
}

func TestReplaceKeepsTheNewRequirementsWhenALaterFileFails(t *testing.T) {
	// Short enough to exist, too long for the name of a copy.
	uncopiable := strings.Repeat("n", 250)
	previous := []string{mainFile, mainText, nestedFile, nestedText, "stale.toml", "stale", "old/stale.toml", "stale"}
	for _, tt := range []struct{ name, bad, obstacle, theirs string }{
		{"cannot be prepared", "bad.toml", blocker("bad.toml", 1), "/theirs.txt"},
		{"cannot be prepared in a nested folder", "fresh/bad.toml", blocker("fresh/bad.toml", 1), "/theirs.txt"},
		{"cannot be put in place", uncopiable, uncopiable, ""},
	} {
		t.Run(tt.name, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, policyOf(previous...))
			put(t, at(base, folderName, tt.obstacle+tt.theirs), "theirs")
			next := policyOf(mainFile, otherText, tt.bad, "x", nestedFile, "{}", "fresh/new.toml", "new")

			if err := f.Replace(policyOf(previous...), next); !errors.Is(err, folder.ErrUnfinished) {
				t.Errorf("Replace: %v, want ErrUnfinished", err)
			}
			wantTree(t, base, layout(
				mainFile, otherText, nestedFile, "{}", "fresh/new.toml", "new",
				"stale.toml", "stale", "old/stale.toml", "stale", tt.obstacle+tt.theirs, "theirs",
			))

			must(t, os.RemoveAll(at(base, folderName, tt.obstacle)))
			replace(t, f, policyOf(previous...), next)
			wantTree(t, base, layout(
				mainFile, otherText, tt.bad, "x", nestedFile, "{}", "fresh/new.toml", "new",
			))
		})
	}
}

func TestReplaceWritesEverythingButTheUnwritableFile(t *testing.T) {
	for name, bad := range map[string]string{
		"in the policy folder": tooLongName,
		"in a nested folder":   "marketplace/plugins/slack/" + tooLongName,
	} {
		t.Run(name, func(t *testing.T) {
			base, f := newFolder(t)
			previous := policyOf(mainFile, mainText, nestedFile, nestedText, "stale.toml", "stale")
			write(t, f, previous)

			next := policyOf(mainFile, otherText, bad, "x", nestedFile, "{}", "fresh/new.toml", "new")
			if err := f.Replace(previous, next); !errors.Is(err, folder.ErrUnfinished) {
				t.Errorf("Replace: %v, want ErrUnfinished", err)
			}
			wantTree(t, base, layout(
				mainFile, otherText, nestedFile, "{}", "fresh/new.toml", "new", "stale.toml", "stale",
			))
		})
	}
}

func TestReplaceBringsThePreviousPolicyBackWhenRequirementsCannotBeReplaced(t *testing.T) {
	for _, tt := range []struct {
		name           string
		previous, next []string
		index          int
	}{
		{
			name:     "requirements first",
			previous: []string{mainFile, mainText, nestedFile, nestedText},
			next:     []string{mainFile, otherText, nestedFile, "{}", "fresh/new.toml", "x"},
			index:    0,
		},
		{
			name:     "requirements after other files",
			previous: []string{nestedFile, nestedText, mainFile, mainText},
			next:     []string{nestedFile, "{}", "fresh/new.toml", "x", mainFile, otherText},
			index:    2,
		},
		{
			name:     "file becomes a folder",
			previous: []string{"a", "file", mainFile, mainText},
			next:     []string{"a/b", "nested", mainFile, otherText},
			index:    1,
		},
		{
			name:     "folder becomes a file",
			previous: []string{"a/b", "nested", mainFile, mainText},
			next:     []string{"a", "file", mainFile, otherText},
			index:    1,
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			base, f := newFolder(t)
			previous := policyOf(tt.previous...)
			write(t, f, previous)
			put(t, at(base, folderName, blocker(mainFile, tt.index), "theirs.txt"), "theirs")
			before := tree(t, base)

			err := f.Replace(previous, policyOf(tt.next...))
			if err == nil || errors.Is(err, policy.ErrInvalid) || errors.Is(err, folder.ErrUnfinished) {
				t.Errorf("Replace: %v, want an error other than ErrInvalid and ErrUnfinished", err)
			}
			wantIntact(t, f, previous)
			wantTree(t, base, before)
		})
	}
}

func TestReplaceRefusesAnInvalidPolicyAndTouchesNothing(t *testing.T) {
	for name, next := range map[string]policy.Policy{
		"no requirements.toml":   policyOf("fresh.toml", "x"),
		"path leaves the folder": policyOf("../escaped.toml", "x", mainFile, otherText),
	} {
		t.Run(name, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, approved())
			before := tree(t, base)
			if err := f.Replace(approved(), next); !errors.Is(err, policy.ErrInvalid) {
				t.Errorf("Replace: %v, want ErrInvalid", err)
			}
			wantIntact(t, f, approved())
			wantTree(t, base, before)
		})
	}
}
