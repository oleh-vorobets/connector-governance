package folder

import (
	"errors"
	"io/fs"
	"os"
	"strings"

	"connector-agent/internal/policy"
)

// ownedFiles maps a path to the contents the agent wrote or is about to write there.
type ownedFiles map[string][]string

func (f Folder) ownedFiles(policies ...policy.Policy) ownedFiles {
	own := ownedFiles{}
	for _, p := range policies {
		for _, file := range p.Files {
			target := f.target(file)
			own[target] = append(own[target], file.Contents)
		}
	}
	return own
}

// clearForFile makes sure that a rename over target succeeds and loses nothing the agent did not write.
func (own ownedFiles) clearForFile(root *os.Root, target string) error {
	info, err := root.Lstat(target)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if info.IsDir() {
		return own.clearFolder(root, target)
	}
	if own.wrote(root, target, info) {
		return nil
	}
	copied, err := exists(root, target+policy.CopySuffix)
	if copied || err != nil {
		return err
	}
	// A hard link leaves the file in place until the rename, so there is no moment without rules.
	if root.Link(target, target+policy.CopySuffix) == nil {
		return nil
	}
	return root.Rename(target, target+policy.CopySuffix)
}

func (own ownedFiles) clearForFolder(root *os.Root, name string) error {
	info, err := root.Lstat(name)
	if err != nil {
		return err
	}
	if own.wrote(root, name, info) {
		return root.Remove(name)
	}
	return moveAside(root, name)
}

func (own ownedFiles) clearFolder(root *os.Root, name string) error {
	for target := range own {
		if !strings.HasPrefix(target, name+"/") {
			continue
		}
		if err := removeFile(root, target); err != nil {
			return err
		}
		removeEmptyParents(root, target, len(parents(name)))
	}
	left, err := exists(root, name)
	if !left {
		return err
	}
	return moveAside(root, name)
}

func (own ownedFiles) wrote(root *os.Root, target string, info fs.FileInfo) bool {
	if !info.Mode().IsRegular() {
		return false
	}
	for _, contents := range own[target] {
		if same, err := holds(root, target, contents); same && err == nil {
			return true
		}
	}
	return false
}

func moveAside(root *os.Root, name string) error {
	copied, err := exists(root, name+policy.CopySuffix)
	if err != nil {
		return err
	}
	if copied {
		return root.RemoveAll(name)
	}
	return root.Rename(name, name+policy.CopySuffix)
}
