package folder

import (
	"errors"
	"fmt"
	"os"
	"path"
	"strings"

	"connector-agent/internal/policy"
)

const (
	builtName = ".connector-agent-folder.tmp"
	movedName = ".connector-agent-original.tmp"
)

// linkedPart returns the outermost part of the folder's name that is a link or a file, or "".
func (f Folder) linkedPart(root *os.Root) string {
	for _, part := range parents(f.name + "/") {
		info, err := root.Lstat(part)
		if err != nil {
			return ""
		}
		if !info.IsDir() {
			return part
		}
	}
	return ""
}

// swapIn builds the complete folder beside linked before it takes linked's place.
func (f Folder) swapIn(root *os.Root, linked string, p policy.Policy) error {
	built, moved := beside(linked, builtName), beside(linked, movedName)
	for _, name := range []string{built, moved} {
		if left, err := exists(root, name); left || err != nil {
			return errors.Join(fmt.Errorf("%s is in the way", name), err)
		}
	}
	next := Folder{base: f.base, name: built + strings.TrimPrefix(f.name, linked)}
	if err := next.restore(root, p, p); err != nil {
		return errors.Join(err, root.RemoveAll(built))
	}
	if exchange(root, built, linked) == nil {
		return keepOriginal(root, built, linked)
	}
	// Without an exchange, two renames in a row are the shortest gap there is.
	if err := root.Rename(linked, moved); err != nil {
		return errors.Join(err, root.RemoveAll(built))
	}
	if err := root.Rename(built, linked); err != nil {
		return errors.Join(err, root.Rename(moved, linked), root.RemoveAll(built))
	}
	return keepOriginal(root, moved, linked)
}

// finishSwap clears up after a crash during swapIn. What it cannot clear is left for the next attempt.
func (f Folder) finishSwap(root *os.Root) {
	for _, part := range parents(f.name + "/") {
		for _, name := range []string{beside(part, movedName), beside(part, builtName)} {
			info, err := root.Lstat(name)
			if err != nil {
				continue
			}
			if info.IsDir() {
				root.RemoveAll(name)
			} else if there, err := exists(root, part); there {
				keepOriginal(root, name, part)
			} else if err == nil {
				root.Rename(name, part)
			}
		}
		if info, err := root.Lstat(part); err != nil || !info.IsDir() {
			return
		}
	}
}

func keepOriginal(root *os.Root, from, name string) error {
	copied, err := exists(root, name+policy.CopySuffix)
	if err != nil {
		return err
	}
	if copied {
		return root.Remove(from)
	}
	return root.Rename(from, name+policy.CopySuffix)
}

func beside(name, other string) string {
	return path.Join(path.Dir(name), other)
}
