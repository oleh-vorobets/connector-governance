package folder_test

import (
	"io/fs"
	"maps"
	"os"
	"path"
	"path/filepath"
	"strings"
	"testing"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
)

const (
	folderName = "OpenAI/Codex"
	mainFile   = "requirements.toml"
	nestedFile = "marketplace/plugins/slack/.mcp.json"

	mainText   = "approved = \"zebra\"\n"
	nestedText = "{\"server\": \"zebra\"}\n"
	otherText  = "approved = \"cobra\"\n"

	folderEntry = "drwxr-xr-x"
	fileEntry   = "-rw-r--r-- "
)

var tooLongName = strings.Repeat("n", 300)

func policyOf(pathsAndTexts ...string) policy.Policy {
	p := policy.Policy{Version: 1}
	for i := 0; i < len(pathsAndTexts); i += 2 {
		p.Files = append(p.Files, policy.File{Path: pathsAndTexts[i], Contents: pathsAndTexts[i+1]})
	}
	return p
}

func approved() policy.Policy {
	return policyOf(nestedFile, nestedText, mainFile, mainText)
}

// newFolder returns a base that does not exist yet, and the policy folder below it.
func newFolder(t *testing.T) (string, folder.Folder) {
	t.Helper()
	base := filepath.Join(t.TempDir(), "base")
	return base, folder.New(base, folderName)
}

func at(base string, parts ...string) string {
	return filepath.Join(base, filepath.FromSlash(path.Join(parts...)))
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func put(t *testing.T, file, text string) {
	t.Helper()
	must(t, os.MkdirAll(filepath.Dir(file), 0o755))
	must(t, os.WriteFile(file, []byte(text), 0o644))
}

func putPolicy(t *testing.T, base string, p policy.Policy) {
	t.Helper()
	for _, file := range p.Files {
		put(t, at(base, folderName, file.Path), file.Contents)
	}
}

// moveAway takes whatever is at the path to a place outside base and returns that place.
func moveAway(t *testing.T, from string) string {
	t.Helper()
	to := filepath.Join(t.TempDir(), "moved")
	must(t, os.Rename(from, to))
	return to
}

func replaceByLink(t *testing.T, from string) {
	t.Helper()
	must(t, os.Symlink(moveAway(t, from), from))
}

func write(t *testing.T, f folder.Folder, p policy.Policy) {
	t.Helper()
	if err := f.Write(p); err != nil {
		t.Fatalf("Write: %v", err)
	}
	wantIntact(t, f, p)
}

func wantIntact(t *testing.T, f folder.Folder, p policy.Policy) {
	t.Helper()
	if err := f.Verify(p); err != nil {
		t.Errorf("Verify: %v, want nil", err)
	}
}

// tree describes everything at and below root without following links. A missing root has no entries.
func tree(t *testing.T, root string) map[string]string {
	t.Helper()
	entries := map[string]string{}
	if _, err := os.Lstat(root); os.IsNotExist(err) {
		return entries
	}
	must(t, filepath.WalkDir(root, func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		text := info.Mode().String()
		switch {
		case info.Mode()&fs.ModeSymlink != 0:
			target, err := os.Readlink(name)
			if err != nil {
				return err
			}
			text = "link to " + target
		case info.Mode().IsRegular():
			contents, err := os.ReadFile(name)
			if err != nil {
				return err
			}
			text += " " + string(contents)
		}
		relative, err := filepath.Rel(root, name)
		entries[filepath.ToSlash(relative)] = text
		return err
	}))
	return entries
}

// layout is the tree of base that holds exactly these files, with the agreed modes.
func layout(pathsAndTexts ...string) map[string]string {
	entries := map[string]string{".": folderEntry}
	for i := 0; i < len(pathsAndTexts); i += 2 {
		file := path.Join(folderName, pathsAndTexts[i])
		entries[file] = fileEntry + pathsAndTexts[i+1]
		for parent := path.Dir(file); parent != "."; parent = path.Dir(parent) {
			entries[parent] = folderEntry
		}
	}
	return entries
}

func wantTree(t *testing.T, root string, want map[string]string) {
	t.Helper()
	if got := tree(t, root); !maps.Equal(got, want) {
		t.Errorf("tree of %s\n got: %q\nwant: %q", root, got, want)
	}
}

func copies(t *testing.T, base string) []string {
	t.Helper()
	var found []string
	for name := range tree(t, base) {
		if strings.Contains(path.Base(name), policy.CopySuffix) {
			found = append(found, name)
		}
	}
	return found
}
