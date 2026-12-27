package system

import (
	"errors"
	"os"
	"path/filepath"
)

var ErrLocked = errors.New("the agent is already running")

// Lock allows one holder at a time. The operating system frees it when the holder's process ends.
func Lock(path string) (release func(), err error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}
	return openLocked(path)
}
