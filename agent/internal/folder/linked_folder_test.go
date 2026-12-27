package folder_test

import (
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
	"testing"

	"connector-agent/internal/folder"
	"connector-agent/internal/policy"
)

const (
	leftoverFolder   = ".connector-agent-folder.tmp"
	leftoverOriginal = ".connector-agent-original.tmp"
)

var linkedParts = []string{"OpenAI", folderName}

// companyRules puts the company's own requirements.toml in a folder in base that a link at part can point to.
func companyRules(t *testing.T, base, part string) (target string) {
	t.Helper()
	target = at(base, "elsewhere")
	put(t, at(target, strings.TrimPrefix(folderName+"/"+mainFile, part)), otherText)
	must(t, os.MkdirAll(filepath.Dir(at(base, part)), 0o755))
	return target
}

func TestAFailureLeavesALinkedPolicyFolderAlone(t *testing.T) {
	next := policyOf(mainFile, mainText, nestedFile, nestedText, tooLongName, "x")
	for call, change := range map[string]func(folder.Folder) error{
		"Write":   func(f folder.Folder) error { return f.Write(next) },
		"Replace": func(f folder.Folder) error { return f.Replace(policyOf(mainFile, otherText), next) },
	} {
		for _, part := range linkedParts {
			for _, kind := range []string{"relative", "absolute"} {
				t.Run(call+" "+part+" "+kind, func(t *testing.T) {
					base, f := newFolder(t)
					link, target := at(base, part), companyRules(t, base, part)
					if kind == "relative" {
						relative, err := filepath.Rel(filepath.Dir(link), target)
						must(t, err)
						target = relative
					}
					must(t, os.Symlink(target, link))
					before := tree(t, base)

					if err := change(f); err == nil {
						t.Error("no error although a file cannot be written")
					}
					wantTree(t, base, before)
				})
			}
		}
	}
}

func TestWriteSwapsALinkedPolicyFolderOnlyWhenTheNewOneIsComplete(t *testing.T) {
	// Many files, so that a folder that fills up in place is seen half full.
	p := policyOf(mainFile, mainText)
	for i := range 300 {
		p.Files = append(p.Files, policy.File{Path: fmt.Sprintf("rules/%d.rules", i), Contents: "rule"})
	}
	for _, part := range linkedParts {
		t.Run(part, func(t *testing.T) {
			base, f := newFolder(t)
			must(t, os.Symlink(companyRules(t, base, part), at(base, part)))
			written := make(chan struct{})
			firstSeen := make(chan error, 1)
			go func() {
				for {
					if info, err := os.Lstat(at(base, part)); err == nil && info.IsDir() {
						firstSeen <- f.Verify(p)
						return
					}
					select {
					case <-written:
						firstSeen <- nil
						return
					default:
					}
				}
			}()

			err := f.Write(p)
			close(written)
			must(t, err)
			if err := <-firstSeen; err != nil {
				t.Errorf("the new folder was in place before it was complete: %v", err)
			}
		})
	}
}

func TestWriteCleansUpAfterAnInterruptedSwap(t *testing.T) {
	for _, part := range linkedParts {
		for name, linkAt := range map[string]string{
			"before the link was moved": part,
			"after the link was moved":  path.Join(path.Dir(part), leftoverOriginal),
		} {
			t.Run(part+" "+name, func(t *testing.T) {
				base, f := newFolder(t)
				target := companyRules(t, base, part)
				want := layout(mainFile, mainText, nestedFile, nestedText)
				for entry, text := range tree(t, target) {
					want[path.Join("elsewhere", entry)] = text
				}
				want[part+policy.CopySuffix] = "link to " + target
				must(t, os.Symlink(target, at(base, linkAt)))
				leftover := at(base, path.Dir(part), leftoverFolder)
				put(t, filepath.Join(leftover, "requirements.toml"), "half")
				put(t, filepath.Join(leftover, "deep", "leftover.txt"), "half")

				write(t, f, approved())
				wantTree(t, base, want)
			})
		}
	}
}
