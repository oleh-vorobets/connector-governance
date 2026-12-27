package folder_test

import (
	"maps"
	"os"
	"testing"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
)

func replace(t *testing.T, f folder.Folder, previous, next policy.Policy) {
	t.Helper()
	if err := f.Replace(previous, next); err != nil {
		t.Fatalf("Replace: %v", err)
	}
	wantIntact(t, f, next)
}

func TestReplace(t *testing.T) {
	for _, tt := range []struct {
		name           string
		previous, next []string
		unrelated      []string
	}{
		{
			name:     "contents change",
			previous: []string{nestedFile, nestedText, mainFile, mainText},
			next:     []string{nestedFile, "{}", mainFile, otherText},
		},
		{
			name:     "same policy",
			previous: []string{nestedFile, nestedText, mainFile, mainText},
			next:     []string{nestedFile, nestedText, mainFile, mainText},
		},
		{
			name:     "file added",
			previous: []string{mainFile, mainText},
			next:     []string{mainFile, mainText, nestedFile, nestedText},
		},
		{
			name:     "stale file and all its folders",
			previous: []string{nestedFile, nestedText, "stale.toml", "stale", mainFile, mainText},
			next:     []string{mainFile, otherText},
		},
		{
			name:     "stale file beside a listed one",
			previous: []string{nestedFile, nestedText, "marketplace/plugins/github/.mcp.json", "{}", mainFile, mainText},
			next:     []string{"marketplace/plugins/github/.mcp.json", "{}", mainFile, mainText},
		},
		{
			name:      "stale file beside an unrelated one",
			previous:  []string{nestedFile, nestedText, mainFile, mainText},
			next:      []string{mainFile, mainText},
			unrelated: []string{"marketplace/plugins/slack/theirs.txt", "theirs"},
		},
		{
			name:      "unrelated file higher up",
			previous:  []string{nestedFile, nestedText, mainFile, mainText},
			next:      []string{mainFile, mainText},
			unrelated: []string{"marketplace/theirs.txt", "theirs", "config.toml", "theirs"},
		},
		{
			name:     "file becomes a folder",
			previous: []string{"a", "file", mainFile, mainText},
			next:     []string{"a/b", "nested", mainFile, mainText},
		},
		{
			name:     "folder becomes a file",
			previous: []string{"a/b", "nested", mainFile, mainText},
			next:     []string{"a", "file", mainFile, mainText},
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, policyOf(tt.previous...))
			putPolicy(t, base, policyOf(tt.unrelated...))

			replace(t, f, policyOf(tt.previous...), policyOf(tt.next...))
			want := layout(tt.next...)
			maps.Copy(want, layout(tt.unrelated...))
			wantTree(t, base, want)
		})
	}
}

func TestReplaceAcceptsAMissingStaleFile(t *testing.T) {
	for _, gone := range []string{nestedFile, "marketplace/plugins/slack", "marketplace"} {
		t.Run(gone, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, approved())
			moveAway(t, at(base, folderName, gone))
			replace(t, f, approved(), policyOf(mainFile, otherText))
			wantTree(t, base, layout(mainFile, otherText))
		})
	}
}

func TestReplaceNeverRemovesThroughALink(t *testing.T) {
	for _, part := range []string{"marketplace", "marketplace/plugins", "marketplace/plugins/slack"} {
		for place, target := range linkTargets {
			t.Run(part+" "+place, func(t *testing.T) {
				base, f := newFolder(t)
				write(t, f, approved())
				link, target := at(base, folderName, part), at(base, target)
				must(t, os.Rename(link, target))
				must(t, os.Symlink(target, link))
				before := tree(t, target)

				replace(t, f, approved(), policyOf(mainFile, otherText))
				wantTree(t, target, before)
			})
		}
	}
}
