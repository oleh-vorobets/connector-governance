package folder_test

import (
	"os"
	"path/filepath"
	"testing"

	"connector-agent/internal/policy"
)

// Everything that can stand in the way, put at a path whose parent may be missing.
var things = map[string]func(t *testing.T, name string){
	"file": func(t *testing.T, name string) { put(t, name, otherText) },
	"link": func(t *testing.T, name string) {
		put(t, filepath.Join(filepath.Dir(name), "elsewhere", "theirs.txt"), otherText)
		must(t, os.Symlink("elsewhere", name))
	},
	"dangling link": func(t *testing.T, name string) {
		must(t, os.MkdirAll(filepath.Dir(name), 0o755))
		must(t, os.Symlink("nowhere", name))
	},
	"folder":       func(t *testing.T, name string) { put(t, filepath.Join(name, "deep", "theirs.txt"), otherText) },
	"empty folder": func(t *testing.T, name string) { must(t, os.MkdirAll(name, 0o755)) },
}

var obstacles = []struct {
	part   string
	things []string
}{
	{"OpenAI", []string{"file", "link", "dangling link"}},
	{"OpenAI/Codex", []string{"file", "link", "dangling link"}},
	{"OpenAI/Codex/marketplace", []string{"file", "link", "dangling link"}},
	{"OpenAI/Codex/marketplace/plugins/slack", []string{"file", "link", "dangling link"}},
	{"OpenAI/Codex/requirements.toml", []string{"file", "link", "dangling link", "folder", "empty folder"}},
	{"OpenAI/Codex/" + nestedFile, []string{"file", "link", "dangling link", "folder", "empty folder"}},
}

func TestWriteKeepsWhatItReplaces(t *testing.T) {
	for _, tt := range obstacles {
		for _, thing := range tt.things {
			t.Run(tt.part+" "+thing, func(t *testing.T) {
				base, f := newFolder(t)
				original := at(base, tt.part)
				things[thing](t, original)
				before := tree(t, original)

				write(t, f, approved())
				wantTree(t, original+policy.CopySuffix, before)
				wantCopies(t, base, tt.part+policy.CopySuffix)
			})
		}
	}
}

func TestWriteNeverOverwritesACopy(t *testing.T) {
	for _, tt := range obstacles {
		for _, thing := range tt.things {
			for earlier := range things {
				t.Run(tt.part+" "+thing+" over "+earlier, func(t *testing.T) {
					base, f := newFolder(t)
					original := at(base, tt.part)
					things[thing](t, original)
					aside := filepath.Join(t.TempDir(), "copy")
					things[earlier](t, aside)
					must(t, os.Rename(aside, original+policy.CopySuffix))
					before := tree(t, original+policy.CopySuffix)

					write(t, f, approved())
					wantTree(t, original+policy.CopySuffix, before)
					wantCopies(t, base, tt.part+policy.CopySuffix)
				})
			}
		}
	}
}

func TestWriteKeepsTheFirstOriginalOnly(t *testing.T) {
	for _, file := range []string{mainFile, nestedFile} {
		t.Run(file, func(t *testing.T) {
			base, f := newFolder(t)
			name := at(base, folderName, file)
			put(t, name, "theirs")
			write(t, f, approved())
			wantTree(t, name+policy.CopySuffix, map[string]string{".": fileEntry + "theirs"})

			put(t, name, otherText)
			write(t, f, approved())
			wantTree(t, name+policy.CopySuffix, map[string]string{".": fileEntry + "theirs"})
		})
	}
}

func TestWriteKeepsATamperedFile(t *testing.T) {
	for _, file := range []string{mainFile, nestedFile} {
		t.Run(file, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, approved())
			put(t, at(base, folderName, file), otherText)
			write(t, f, approved())
			wantTree(t, at(base, folderName, file+policy.CopySuffix), map[string]string{".": fileEntry + otherText})
			wantCopies(t, base, folderName+"/"+file+policy.CopySuffix)
		})
	}
}

func TestWriteMakesNoCopyOfAFileWithThePolicyContents(t *testing.T) {
	for name, change := range map[string]func(t *testing.T, file string){
		"untouched":    func(*testing.T, string) {},
		"mode changed": func(t *testing.T, file string) { must(t, os.Chmod(file, 0o600)) },
	} {
		t.Run(name, func(t *testing.T) {
			base, f := newFolder(t)
			putPolicy(t, base, approved())
			change(t, at(base, folderName, mainFile))
			change(t, at(base, folderName, nestedFile))
			write(t, f, approved())
			wantCopies(t, base)
		})
	}
}

func TestReplaceKeepsOnlyFilesTheAgentDidNotWrite(t *testing.T) {
	previous := approved()
	next := policyOf(nestedFile, "{\"server\": \"heron\"}\n", mainFile, "approved = \"heron\"\n")
	for _, file := range []string{mainFile, nestedFile} {
		t.Run(file, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, previous)
			put(t, at(base, folderName, file), otherText)
			replace(t, f, previous, next)
			wantTree(t, at(base, folderName, file+policy.CopySuffix), map[string]string{".": fileEntry + otherText})
			wantCopies(t, base, folderName+"/"+file+policy.CopySuffix)
		})
	}
}

func wantCopies(t *testing.T, base string, want ...string) {
	t.Helper()
	got := copies(t, base)
	if len(got) != len(want) || (len(want) == 1 && got[0] != want[0]) {
		t.Errorf("copies: %q, want %q", got, want)
	}
}
