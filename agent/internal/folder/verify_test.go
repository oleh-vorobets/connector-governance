package folder_test

import (
	"os"
	"strings"
	"testing"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
)

func overwrite(text string) func(*testing.T, string) {
	return func(t *testing.T, name string) { put(t, name, text) }
}

func chmod(mode os.FileMode) func(*testing.T, string) {
	return func(t *testing.T, name string) { must(t, os.Chmod(name, mode)) }
}

func TestVerifyFindsDamageAndWriteRepairsIt(t *testing.T) {
	for _, tt := range []struct {
		name   string
		parts  []string
		damage func(t *testing.T, name string)
	}{
		{"same length", []string{mainFile}, overwrite("approved = \"cobra\"\n")},
		{"same length", []string{nestedFile}, overwrite("{\"server\": \"cobra\"}\n")},
		{"longer", []string{mainFile, nestedFile}, overwrite(mainText + nestedText + "cobra")},
		{"empty", []string{mainFile, nestedFile}, overwrite("")},
		{"deleted", []string{mainFile, nestedFile}, func(t *testing.T, name string) {
			must(t, os.Remove(name))
		}},
		{"link to an identical file", []string{mainFile, nestedFile}, replaceByLink},
		{"directory", []string{mainFile, nestedFile}, func(t *testing.T, name string) {
			must(t, os.Remove(name))
			must(t, os.Mkdir(name, 0o755))
		}},
		{"mode 0666", []string{mainFile, nestedFile}, chmod(0o666)},
		{"mode 0600", []string{mainFile, nestedFile}, chmod(0o600)},
		{"link to an identical folder", managedFolders, replaceByLink},
		{"mode 0777", managedFolders, chmod(0o777)},
		{"missing", managedFolders, func(t *testing.T, name string) { moveAway(t, name) }},
	} {
		for _, part := range tt.parts {
			t.Run(tt.name+" "+part, func(t *testing.T) {
				base, f := newFolder(t)
				write(t, f, approved())
				tt.damage(t, at(base, folderName, part))
				wantDamageRepaired(t, base, f)
			})
		}
	}
}

// Relative to the policy folder: "" is the folder itself and ".." is OpenAI.
var managedFolders = []string{"", "..", "marketplace", "marketplace/plugins", "marketplace/plugins/slack"}

func wantDamageRepaired(t *testing.T, base string, f folder.Folder) {
	t.Helper()
	wantDamaged(t, base, f, approved())
	write(t, f, approved())
}

func wantDamaged(t *testing.T, base string, f folder.Folder, p policy.Policy) {
	t.Helper()
	before := tree(t, base)
	err := f.Verify(p)
	wantTree(t, base, before)
	if err == nil {
		t.Error("Verify: nil, want an error")
		return
	}
	for _, secret := range []string{"zebra", "cobra"} {
		if strings.Contains(err.Error(), secret) {
			t.Errorf("the error text holds file contents: %v", err)
		}
	}
}

func TestVerifyBeforeAnyWrite(t *testing.T) {
	base, f := newFolder(t)
	wantDamaged(t, base, f, approved())
}

func TestVerifyOfAnotherPolicy(t *testing.T) {
	base, f := newFolder(t)
	write(t, f, approved())
	wantDamaged(t, base, f, policyOf(nestedFile, nestedText, mainFile, otherText))
}
