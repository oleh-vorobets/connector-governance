package folder

import (
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"

	"connector-agent/internal/osfile"
	"connector-agent/internal/policy"
)

func (f Folder) verify(root *os.Root, p policy.Policy) error {
	for _, file := range p.Files {
		if err := f.verifyFile(root, file); err != nil {
			return err
		}
	}
	return nil
}

func (f Folder) verifyFile(root *os.Root, file policy.File) error {
	target := f.target(file)
	for _, parent := range parents(target) {
		info, err := root.Lstat(parent)
		if err != nil {
			return err
		}
		if !info.IsDir() || !osfile.Protected(info, folderMode) {
			return fmt.Errorf("%s is not a folder that only the agent can write", parent)
		}
	}
	return verifyTarget(root, target, file.Contents)
}

func verifyTarget(root *os.Root, target, contents string) error {
	info, err := root.Lstat(target)
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() || !osfile.Protected(info, fileMode) {
		return fmt.Errorf("%s is not a file that only the agent can write", target)
	}
	same, err := holds(root, target, contents)
	if err != nil {
		return err
	}
	if !same {
		return fmt.Errorf("%s has other contents", target)
	}
	return nil
}

func holds(root *os.Root, target, contents string) (bool, error) {
	opened, err := root.Open(target)
	if err != nil {
		return false, err
	}
	defer opened.Close()
	found, err := io.ReadAll(io.LimitReader(opened, int64(len(contents))+1))
	return string(found) == contents, err
}

func exists(root *os.Root, name string) (bool, error) {
	_, err := root.Lstat(name)
	if errors.Is(err, fs.ErrNotExist) {
		return false, nil
	}
	return err == nil, err
}
