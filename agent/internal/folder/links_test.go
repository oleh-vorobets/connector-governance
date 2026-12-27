package folder_test

import (
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"testing"
)

var linkTargets = map[string]string{
	"outside base":             "../elsewhere",
	"inside base":              "elsewhere",
	"inside the policy folder": folderName + "/elsewhere",
}

func TestWriteNeverFollowsALink(t *testing.T) {
	parts := []string{
		"OpenAI",
		"OpenAI/Codex",
		"OpenAI/Codex/marketplace",
		"OpenAI/Codex/marketplace/plugins",
		"OpenAI/Codex/marketplace/plugins/slack",
		"OpenAI/Codex/marketplace/plugins/slack/.mcp.json",
		"OpenAI/Codex/requirements.toml",
	}
	for _, part := range parts {
		for place, target := range linkTargets {
			if place == "inside the policy folder" && (part == "OpenAI" || part == folderName) {
				continue
			}
			for state, prepare := range targetStates {
				t.Run(part+" "+place+" "+state, func(t *testing.T) {
					base, f := newFolder(t)
					putPolicy(t, base, approved())
					link, target := at(base, part), at(base, target)
					must(t, os.Rename(link, target))
					must(t, os.Symlink(target, link))
					prepare(t, target)
					before := tree(t, target)

					write(t, f, approved())
					wantTree(t, target, before)
					wantNoLinks(t, base, nestedFile)
					wantNoLinks(t, base, mainFile)
				})
			}
		}
	}
}

// Each state starts from a target that holds exactly what the policy wants there.
var targetStates = map[string]func(t *testing.T, target string){
	"identical": func(*testing.T, string) {},
	"different": func(t *testing.T, target string) {
		must(t, filepath.WalkDir(target, func(name string, entry fs.DirEntry, err error) error {
			if err != nil || entry.IsDir() {
				return err
			}
			return os.WriteFile(name, []byte(otherText), 0o644)
		}))
	},
	"empty": func(t *testing.T, target string) {
		info, err := os.Stat(target)
		must(t, err)
		moveAway(t, target)
		if info.IsDir() {
			must(t, os.Mkdir(target, 0o755))
		} else {
			put(t, target, "")
		}
	},
	"missing": func(t *testing.T, target string) { moveAway(t, target) },
}

func wantNoLinks(t *testing.T, base, file string) {
	t.Helper()
	for part := path.Join(folderName, file); part != "."; part = path.Dir(part) {
		info, err := os.Lstat(at(base, part))
		must(t, err)
		if info.Mode()&fs.ModeSymlink != 0 {
			t.Errorf("%s is still a link", part)
		}
	}
}
