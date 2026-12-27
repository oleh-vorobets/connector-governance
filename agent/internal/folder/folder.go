// Package folder keeps the policy files in place inside the folder that ChatGPT desktop reads.
package folder

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"

	"connector-agent/internal/policy"
)

const (
	folderMode fs.FileMode = 0o755
	fileMode   fs.FileMode = 0o644
)

// Folder manages every part of name below base, which the operating system protects.
type Folder struct {
	base, name string
}

func New(base, name string) Folder {
	return Folder{base: base, name: name}
}

// Write puts every file of p in place and reads them back. When one fails, the others are still written.
func (f Folder) Write(p policy.Policy) error {
	if err := p.Validate(); err != nil {
		return err
	}
	root, err := f.open()
	if err != nil {
		return err
	}
	defer root.Close()
	f.finishSwap(root)
	if linked := f.linkedPart(root); linked != "" {
		return f.swapIn(root, linked, p)
	}
	return f.restore(root, p, p)
}

// Verify returns nil only when every file of p is intact. It changes nothing.
func (f Folder) Verify(p policy.Policy) error {
	root, err := os.OpenRoot(f.base)
	if err != nil {
		return err
	}
	defer root.Close()
	return f.verify(root, p)
}

// Replace writes next and then removes what only previous listed. Once the new requirements.toml is
// in place it stays, and a later failure is ErrUnfinished. On any other failure previous is back in place.
func (f Folder) Replace(previous, next policy.Policy) error {
	if err := errors.Join(previous.Validate(), next.Validate()); err != nil {
		return err
	}
	root, err := f.open()
	if err != nil {
		return err
	}
	defer root.Close()
	f.finishSwap(root)
	linked := f.linkedPart(root)
	inPlace := false
	if linked != "" {
		err = f.swapIn(root, linked, next)
	} else {
		inPlace, err = f.update(root, previous, next)
	}
	if err == nil {
		return nil
	}
	if inPlace || f.holdsRules(root, next) {
		return fmt.Errorf("%w: %w", ErrUnfinished, err)
	}
	if linked != "" {
		return err
	}
	return errors.Join(err,
		f.restore(root, previous, next),
		f.removeUnlisted(root, next, previous, sameContents))
}

// update also reports whether the new requirements.toml is in place.
func (f Folder) update(root *os.Root, previous, next policy.Policy) (inPlace bool, err error) {
	inPlace, err = f.write(root, next, previous)
	if err == nil {
		err = f.removeUnlisted(root, previous, next, anyContents)
	}
	if err == nil {
		err = f.verify(root, next)
	}
	return inPlace, err
}

func (f Folder) open() (*os.Root, error) {
	if _, err := os.Stat(f.base); errors.Is(err, fs.ErrNotExist) {
		if err := os.MkdirAll(f.base, folderMode); err != nil {
			return nil, err
		}
		if err := os.Chmod(f.base, folderMode); err != nil {
			return nil, err
		}
	}
	return os.OpenRoot(f.base)
}

func (f Folder) target(file policy.File) string {
	return path.Join(f.name, file.Path)
}

// parents lists the folders above target, outermost first.
func parents(target string) []string {
	var found []string
	for i, char := range target {
		if char == '/' {
			found = append(found, target[:i])
		}
	}
	return found
}
