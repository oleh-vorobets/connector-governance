// Package osfile holds the file operations that differ between operating systems.
package osfile

import (
	"errors"
	"io/fs"
	"os"
)

const typeBits = fs.ModeType

// WriteNew writes and flushes a file at name, replacing whatever a crash left there.
func WriteNew(root *os.Root, name string, data []byte, mode fs.FileMode) error {
	if err := root.Remove(name); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	file, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	_, err = file.Write(data)
	if err == nil {
		err = file.Sync()
	}
	if err = errors.Join(err, file.Close()); err != nil {
		return err
	}
	return root.Chmod(name, mode)
}
