package policy

import (
	"fmt"
	"strings"
	"unicode"
)

func validatePaths(files []File) error {
	// Windows and macOS ignore letter case, so two spellings are one file there.
	taken := map[string]bool{}
	for _, file := range files {
		if !validPath(file.Path) {
			return fmt.Errorf("%w: refused path %q", ErrInvalid, file.Path)
		}
		key := strings.ToLower(file.Path)
		if taken[key] {
			return fmt.Errorf("%w: path %q is listed twice", ErrInvalid, file.Path)
		}
		taken[key] = true
	}
	for key := range taken {
		for i, char := range key {
			if char == '/' && taken[key[:i]] {
				return fmt.Errorf("%w: path %q is both a file and a folder", ErrInvalid, key[:i])
			}
		}
	}
	return nil
}

func validPath(path string) bool {
	if strings.ContainsAny(path, `\:`) || strings.ContainsFunc(path, unicode.IsControl) {
		return false
	}
	for part := range strings.SplitSeq(path, "/") {
		// Windows drops trailing dots and spaces, so such a name would reach another file.
		if part == "" || strings.HasSuffix(part, ".") || strings.HasSuffix(part, " ") {
			return false
		}
		if strings.HasSuffix(strings.ToLower(part), CopySuffix) {
			return false
		}
	}
	return true
}
