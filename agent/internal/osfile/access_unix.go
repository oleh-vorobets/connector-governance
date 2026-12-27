//go:build unix

package osfile

import (
	"io/fs"
	"os"
	"syscall"
)

const writableByOthers = 0o022

// Protected reports whether the file is ours and has exactly this mode.
func Protected(info fs.FileInfo, mode fs.FileMode) bool {
	return info.Mode()&^typeBits == mode && owner(info) == os.Geteuid()
}

// Protect makes Protected true for a file or folder that is not a link.
func Protect(root *os.Root, name string, mode fs.FileMode) error {
	info, err := root.Lstat(name)
	if err != nil {
		return err
	}
	if owner(info) != os.Geteuid() {
		if err := root.Lchown(name, os.Geteuid(), -1); err != nil {
			return err
		}
	}
	return root.Chmod(name, mode)
}

// Trusted reports whether only this account or root could have written the file.
func Trusted(info fs.FileInfo) bool {
	uid := owner(info)
	return info.Mode()&writableByOthers == 0 && (uid == 0 || uid == os.Geteuid())
}

func owner(info fs.FileInfo) int {
	stat, ok := info.Sys().(*syscall.Stat_t)
	if !ok {
		return -1
	}
	return int(stat.Uid)
}
