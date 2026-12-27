package folder_test

import (
	"bytes"
	"encoding/binary"
	"errors"
	"os"
	"path"
	"slices"
	"syscall"
	"testing"

	"connector-agent/internal/policy"
)

const (
	watchedFolder = "marketplace/plugins/slack"
	secondNested  = watchedFolder + "/plugin.json"
	staleFile     = "stale.toml"
	staleNested   = watchedFolder + "/stale.json"
)

var listedOrders = map[string][]string{
	"requirements first":         {mainFile, nestedFile, "b.toml", secondNested, "a.toml"},
	"requirements in the middle": {"b.toml", secondNested, mainFile, nestedFile, "a.toml"},
}

func TestWritePutsFilesInTheListedOrder(t *testing.T) {
	for name, order := range listedOrders {
		t.Run(name, func(t *testing.T) {
			base, f := newFolder(t)
			must(t, os.MkdirAll(at(base, folderName, watchedFolder), 0o755))
			changes := watch(t, base)

			write(t, f, filled(order, "new"))
			put, removed := changes(order)
			wantNames(t, "put in place", put, order)
			wantNames(t, "removed", removed, nil)
		})
	}
}

func TestReplacePutsFilesInTheListedOrderThenRemovesStaleOnes(t *testing.T) {
	for name, order := range listedOrders {
		t.Run(name, func(t *testing.T) {
			base, f := newFolder(t)
			everything := slices.Concat([]string{staleFile, staleNested}, order)
			previous := filled(everything, "old")
			write(t, f, previous)
			changes := watch(t, base)

			replace(t, f, previous, filled(order, "new"))
			put, removed := changes(everything)
			wantNames(t, "put in place", put, order)
			slices.Sort(removed)
			wantNames(t, "removed after the last file was put in place", removed, []string{staleNested, staleFile})
		})
	}
}

func filled(paths []string, text string) policy.Policy {
	p := policy.Policy{Version: 1}
	for _, name := range paths {
		p.Files = append(p.Files, policy.File{Path: name, Contents: text})
	}
	return p
}

func wantNames(t *testing.T, what string, got, want []string) {
	t.Helper()
	if !slices.Equal(got, want) {
		t.Errorf("%s: %q, want %q", what, got, want)
	}
}

// watch returns a function that tells which of the given files were renamed into place since,
// and which were deleted after the last of those renames, both in the order it happened.
func watch(t *testing.T, base string) func(files []string) (put, removed []string) {
	t.Helper()
	fd, err := syscall.InotifyInit1(syscall.IN_NONBLOCK | syscall.IN_CLOEXEC)
	must(t, err)
	t.Cleanup(func() { syscall.Close(fd) })

	folders := map[int32]string{}
	for _, name := range []string{".", watchedFolder} {
		id, err := syscall.InotifyAddWatch(fd, at(base, folderName, name), syscall.IN_MOVED_TO|syscall.IN_DELETE)
		must(t, err)
		folders[int32(id)] = name
	}

	return func(files []string) (put, removed []string) {
		t.Helper()
		for _, e := range readEvents(t, fd) {
			name := path.Join(folders[e.folder], e.name)
			switch {
			case !slices.Contains(files, name):
			case e.mask&syscall.IN_MOVED_TO != 0:
				if len(removed) > 0 {
					t.Errorf("%q removed before %s was put in place", removed, name)
				}
				put, removed = append(put, name), nil
			case e.mask&syscall.IN_DELETE != 0:
				removed = append(removed, name)
			}
		}
		return put, removed
	}
}

type event struct {
	folder int32
	mask   uint32
	name   string
}

func readEvents(t *testing.T, fd int) []event {
	t.Helper()
	var events []event
	buffer := make([]byte, 64*1024)
	for {
		n, err := syscall.Read(fd, buffer)
		if errors.Is(err, syscall.EINTR) {
			continue
		}
		if errors.Is(err, syscall.EAGAIN) {
			return events
		}
		must(t, err)
		for rest := buffer[:n]; len(rest) > 0; {
			end := syscall.SizeofInotifyEvent + int(binary.NativeEndian.Uint32(rest[12:]))
			name, _, _ := bytes.Cut(rest[syscall.SizeofInotifyEvent:end], []byte{0})
			events = append(events, event{
				folder: int32(binary.NativeEndian.Uint32(rest)),
				mask:   binary.NativeEndian.Uint32(rest[4:]),
				name:   string(name),
			})
			rest = rest[end:]
		}
	}
}
