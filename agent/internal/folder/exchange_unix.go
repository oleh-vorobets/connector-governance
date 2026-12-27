//go:build linux || darwin

package folder

import (
	"errors"
	"os"
	"path"
	"runtime"
	"syscall"
	"unsafe"
)

// The syscall package has no name for these calls: renameat2 and renameatx_np.
var exchangeCalls = map[string]uintptr{
	"linux/amd64":  316,
	"linux/arm64":  276,
	"darwin/amd64": 488,
	"darwin/arm64": 488,
}

// Both RENAME_EXCHANGE on Linux and RENAME_SWAP on macOS.
const swapNames = 2

// exchange swaps two names in the same folder in one step. Not every file system can.
func exchange(root *os.Root, a, b string) error {
	call, known := exchangeCalls[runtime.GOOS+"/"+runtime.GOARCH]
	if !known {
		return errors.ErrUnsupported
	}
	parent, err := root.Open(path.Dir(a))
	if err != nil {
		return err
	}
	defer parent.Close()
	from, err := syscall.BytePtrFromString(path.Base(a))
	if err != nil {
		return err
	}
	to, err := syscall.BytePtrFromString(path.Base(b))
	if err != nil {
		return err
	}
	_, _, failure := syscall.Syscall6(call, parent.Fd(), uintptr(unsafe.Pointer(from)),
		parent.Fd(), uintptr(unsafe.Pointer(to)), swapNames, 0)
	if failure != 0 {
		return failure
	}
	return nil
}
