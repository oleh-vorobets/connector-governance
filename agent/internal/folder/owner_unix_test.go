//go:build unix

package folder_test

import (
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"syscall"
	"testing"
)

const anotherOwner = 12345

func TestWriteIgnoresTheUmask(t *testing.T) {
	for _, umask := range []int{0, 0o077} {
		t.Run(fmt.Sprintf("%04o", umask), func(t *testing.T) {
			base, f := newFolder(t)
			defer syscall.Umask(syscall.Umask(umask))
			write(t, f, approved())
			wantTree(t, base, layout(nestedFile, nestedText, mainFile, mainText))
		})
	}
}

func TestWriteTakesFoldersBackFromAnotherOwner(t *testing.T) {
	for _, part := range managedFolders {
		t.Run("folder "+part, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, approved())
			giveAway(t, at(base, folderName, part))
			write(t, f, approved())
			wantOwnFiles(t, base)
			wantTree(t, base, layout(nestedFile, nestedText, mainFile, mainText))
		})
	}
}

func TestVerifyFindsAnotherOwnerAndWriteRepairsIt(t *testing.T) {
	for _, file := range []string{mainFile, nestedFile} {
		t.Run(file, func(t *testing.T) {
			base, f := newFolder(t)
			write(t, f, approved())
			giveAway(t, at(base, folderName, file))
			wantDamageRepaired(t, base, f)
			wantOwnFiles(t, base)
			wantCopies(t, base)
		})
	}
}

func giveAway(t *testing.T, name string) {
	t.Helper()
	if os.Geteuid() != 0 {
		t.Skip("only root can give a file away")
	}
	must(t, os.Chown(name, anotherOwner, -1))
}

func wantOwnFiles(t *testing.T, root string) {
	t.Helper()
	must(t, filepath.WalkDir(root, func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		if owner := info.Sys().(*syscall.Stat_t).Uid; int(owner) != os.Geteuid() {
			t.Errorf("%s belongs to %d, want %d", name, owner, os.Geteuid())
		}
		return nil
	}))
}
