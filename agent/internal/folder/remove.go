package folder

import (
	"os"
	"slices"
	"strings"

	"connector-agent/internal/policy"
)

func anyContents(*os.Root, string, string) bool { return true }

// sameContents spares a file that a failed update never got to replace.
func sameContents(root *os.Root, target, contents string) bool {
	info, err := root.Lstat(target)
	if err != nil || !info.Mode().IsRegular() {
		return false
	}
	same, err := holds(root, target, contents)
	return same && err == nil
}

// removeUnlisted removes the files of old that current does not list, and the folders this empties.
func (f Folder) removeUnlisted(
	root *os.Root, old, current policy.Policy, removable func(*os.Root, string, string) bool,
) error {
	for _, file := range old.Files {
		target := f.target(file)
		if f.isListed(root, target, current) {
			continue
		}
		if removable(root, target, file.Contents) {
			if err := removeFile(root, target); err != nil {
				return err
			}
		}
		removeEmptyParents(root, target, len(parents(f.name+"/")))
	}
	return nil
}

// isListed also recognizes a path that differs only in letter case, where the disk treats both as one file.
func (f Folder) isListed(root *os.Root, target string, p policy.Policy) bool {
	return slices.ContainsFunc(p.Files, func(file policy.File) bool {
		listed := f.target(file)
		if listed == target {
			return true
		}
		if !strings.EqualFold(listed, target) {
			return false
		}
		a, errA := root.Lstat(listed)
		b, errB := root.Lstat(target)
		return errA == nil && errB == nil && os.SameFile(a, b)
	})
}

// removeFile removes a file or a link, but never a folder, and never through a link.
func removeFile(root *os.Root, target string) error {
	above := parents(target)
	if len(realFolders(root, above)) < len(above) {
		return nil
	}
	info, err := root.Lstat(target)
	if err != nil || info.IsDir() {
		return nil
	}
	return root.Remove(target)
}

// removeEmptyParents leaves the outermost folders above target, keep of them, alone.
func removeEmptyParents(root *os.Root, target string, keep int) {
	folders := realFolders(root, parents(target))
	for _, folder := range slices.Backward(folders[min(keep, len(folders)):]) {
		// Fails for a folder that still holds something, which is the point.
		root.Remove(folder)
	}
}

// realFolders returns the names up to the first one that is missing or a link.
func realFolders(root *os.Root, names []string) []string {
	for i, name := range names {
		if info, err := root.Lstat(name); err != nil || !info.IsDir() {
			return names[:i]
		}
	}
	return names
}
