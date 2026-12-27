package osfile

import (
	"io/fs"
	"os"
)

// Windows keeps access in ACLs, which the standard library cannot read. The installer
// sets them on the folders, and files inherit them; see packaging/windows/INSTALL.md.

func Protected(fs.FileInfo, fs.FileMode) bool { return true }

func Protect(*os.Root, string, fs.FileMode) error { return nil }

func Trusted(fs.FileInfo) bool { return true }
