package folder_test

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
)

func TestWritePutsEveryFileInPlace(t *testing.T) {
	want := map[string]map[string]string{
		"codex": {
			".":                               folderEntry,
			"codex":                           folderEntry,
			"codex/requirements.toml":         fileEntry + mainText,
			"codex/marketplace":               folderEntry,
			"codex/marketplace/plugins":       folderEntry,
			"codex/marketplace/plugins/slack": folderEntry,
			"codex/marketplace/plugins/slack/.mcp.json": fileEntry + nestedText,
		},
		"OpenAI/Codex": {
			".":                                      folderEntry,
			"OpenAI":                                 folderEntry,
			"OpenAI/Codex":                           folderEntry,
			"OpenAI/Codex/requirements.toml":         fileEntry + mainText,
			"OpenAI/Codex/marketplace":               folderEntry,
			"OpenAI/Codex/marketplace/plugins":       folderEntry,
			"OpenAI/Codex/marketplace/plugins/slack": folderEntry,
			"OpenAI/Codex/marketplace/plugins/slack/.mcp.json": fileEntry + nestedText,
		},
	}
	for name, entries := range want {
		t.Run(name, func(t *testing.T) {
			base := filepath.Join(t.TempDir(), "base")
			f := folder.New(base, name)
			write(t, f, approved())
			wantTree(t, base, entries)

			write(t, f, approved())
			wantTree(t, base, entries)
		})
	}
}

func TestWriteCorrectsModes(t *testing.T) {
	folders := []string{"", "..", "marketplace", "marketplace/plugins", "marketplace/plugins/slack"}
	files := []string{mainFile, nestedFile}
	for _, tt := range []struct {
		parts []string
		mode  os.FileMode
	}{
		{folders, 0o777},
		{folders, 0o700},
		{files, 0o666},
		{files, 0o600},
		{files, 0o755},
	} {
		for _, part := range tt.parts {
			t.Run(tt.mode.String()+" "+part, func(t *testing.T) {
				base, f := newFolder(t)
				putPolicy(t, base, approved())
				must(t, os.Chmod(at(base, folderName, part), tt.mode))
				write(t, f, approved())
				wantTree(t, base, layout(nestedFile, nestedText, mainFile, mainText))
			})
		}
	}
}

func TestWriteLeavesUnrelatedFilesAlone(t *testing.T) {
	base, f := newFolder(t)
	want := layout(nestedFile, nestedText, mainFile, mainText)
	for _, name := range []string{
		"theirs.txt",
		"OpenAI/theirs.txt",
		"OpenAI/Codex/config.toml",
		"OpenAI/Codex/marketplace/plugins/slack/theirs.txt",
	} {
		put(t, at(base, name), otherText)
		must(t, os.Chmod(at(base, name), 0o600))
		want[name] = "-rw------- " + otherText
	}
	write(t, f, approved())
	wantTree(t, base, want)
}

func TestWriteRefusesAnInvalidPolicyAndTouchesNothing(t *testing.T) {
	for name, p := range map[string]policy.Policy{
		"no requirements.toml":   policyOf(nestedFile, nestedText),
		"path leaves the folder": policyOf("../escaped.toml", mainText, mainFile, mainText),
	} {
		t.Run(name+", nothing there", func(t *testing.T) {
			base, f := newFolder(t)
			if err := f.Write(p); !errors.Is(err, policy.ErrInvalid) {
				t.Errorf("Write: %v, want ErrInvalid", err)
			}
			wantTree(t, base, map[string]string{})
		})
		t.Run(name+", earlier files there", func(t *testing.T) {
			base, f := newFolder(t)
			put(t, at(base, folderName, mainFile), otherText)
			must(t, os.Chmod(at(base, folderName), 0o700))
			before := tree(t, base)
			if err := f.Write(p); !errors.Is(err, policy.ErrInvalid) {
				t.Errorf("Write: %v, want ErrInvalid", err)
			}
			wantTree(t, base, before)
		})
	}
}
