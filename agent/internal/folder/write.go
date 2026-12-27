package folder

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"

	"connector-agent/internal/osfile"
	"connector-agent/internal/policy"
)

type stagedFile struct {
	temporary, target string
}

// write puts p in place and stops only when requirements.toml fails; inPlace tells whether it did not.
// Contents that p or other list are the agent's own; anything else in the way is kept as a copy.
func (f Folder) write(root *os.Root, p, other policy.Policy) (inPlace bool, err error) {
	own := f.ownedFiles(p, other)
	rules := path.Join(f.name, policy.Requirements)
	var staged []stagedFile
	defer func() {
		for _, file := range staged {
			root.Remove(file.temporary)
		}
	}()
	var failures []error
	for i := range p.Files {
		file, err := f.stage(root, p, i, own)
		if err != nil && f.target(p.Files[i]) == rules {
			return false, err
		}
		if file != nil {
			staged = append(staged, *file)
		}
		failures = append(failures, err)
	}
	for _, file := range staged {
		err := own.putInPlace(root, file)
		if err != nil && file.target == rules {
			return false, err
		}
		failures = append(failures, err)
	}
	if err := errors.Join(failures...); err != nil {
		return true, err
	}
	return true, f.verify(root, p)
}

// restore puts back every file of p it can: one bad spot must not keep changed rules in force.
func (f Folder) restore(root *os.Root, p, other policy.Policy) error {
	own := f.ownedFiles(p, other)
	var failures []error
	for i := range p.Files {
		file, err := f.stage(root, p, i, own)
		if err == nil && file != nil {
			err = own.putInPlace(root, *file)
			root.Remove(file.temporary)
		}
		failures = append(failures, err)
	}
	if err := errors.Join(failures...); err != nil {
		return err
	}
	return f.verify(root, p)
}

// stage writes one file of p beside its target, or returns nil when the target is intact.
func (f Folder) stage(root *os.Root, p policy.Policy, i int, own ownedFiles) (*stagedFile, error) {
	target := f.target(p.Files[i])
	for _, parent := range parents(target) {
		if err := own.ensureFolder(root, parent); err != nil {
			return nil, err
		}
	}
	if _, err := exists(root, target); err != nil {
		return nil, err
	}
	contents := p.Files[i].Contents
	if verifyTarget(root, target, contents) == nil {
		return nil, nil
	}
	temporary := path.Join(path.Dir(target), fmt.Sprintf(".connector-agent-%d.tmp", i))
	if err := osfile.WriteNew(root, temporary, []byte(contents), fileMode); err != nil {
		root.Remove(temporary)
		return nil, err
	}
	return &stagedFile{temporary, target}, nil
}

func (own ownedFiles) putInPlace(root *os.Root, file stagedFile) error {
	if err := own.clearForFile(root, file.target); err != nil {
		return err
	}
	return root.Rename(file.temporary, file.target)
}

func (own ownedFiles) ensureFolder(root *os.Root, name string) error {
	info, err := root.Lstat(name)
	if err == nil && !info.IsDir() {
		if err := own.clearForFolder(root, name); err != nil {
			return err
		}
		err = fs.ErrNotExist
	}
	if errors.Is(err, fs.ErrNotExist) {
		if err := root.Mkdir(name, folderMode); err != nil {
			return err
		}
	} else if err != nil {
		return err
	}
	return osfile.Protect(root, name, folderMode)
}
