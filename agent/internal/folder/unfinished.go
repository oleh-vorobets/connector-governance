package folder

import (
	"errors"
	"os"
	"slices"

	"connector-agent/internal/policy"
)

// ErrUnfinished means that the new requirements.toml is in place, but not yet everything else.
var ErrUnfinished = errors.New("the new rules are in place, but the update is not finished")

// Unfinished describes what an unfinished Replace left behind, for the next Replace to start from:
// the files of next, the older contents that are still there, and the files that only previous lists.
func (f Folder) Unfinished(previous, next policy.Policy) (policy.Policy, error) {
	root, err := os.OpenRoot(f.base)
	if err != nil {
		return policy.Policy{}, err
	}
	defer root.Close()
	left := policy.Policy{Version: next.Version, Files: slices.Clone(next.Files)}
	for _, older := range previous.Files {
		i := slices.IndexFunc(next.Files, func(file policy.File) bool { return file.Path == older.Path })
		if i >= 0 {
			if older.Path != policy.Requirements && sameContents(root, f.target(older), older.Contents) {
				left.Files[i] = older
			}
			continue
		}
		left.Files = append(left.Files, older)
		if left.Validate() != nil {
			left.Files = left.Files[:len(left.Files)-1]
		}
	}
	return left, nil
}

func (f Folder) holdsRules(root *os.Root, p policy.Policy) bool {
	return slices.ContainsFunc(p.Files, func(file policy.File) bool {
		return file.Path == policy.Requirements && sameContents(root, f.target(file), file.Contents)
	})
}
