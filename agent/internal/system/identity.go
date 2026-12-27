package system

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
)

const maxNameLength = 255

func Platform(goos string) string {
	if goos == "darwin" {
		return "macos"
	}
	return goos
}

// MachineID identifies this computer, or one demonstration folder on it, to the server.
func MachineID(root string) (string, error) {
	id, err := operatingSystemID()
	if err != nil {
		return "", err
	}
	return HashMachineID(id, root)
}

// HashMachineID mixes root in, so that a demonstration never enrolls as the real computer.
func HashMachineID(id, root string) (string, error) {
	id = strings.ToLower(strings.TrimSpace(id))
	if id == "" || id == "uninitialized" {
		return "", errors.New("this computer has no machine id")
	}
	sum := sha256.Sum256([]byte("connector-agent\x00" + id + "\x00" + root))
	return hex.EncodeToString(sum[:]), nil
}

func TrimName(hostname string) string {
	name := []rune(strings.TrimSpace(hostname))
	if len(name) == 0 {
		return "unknown"
	}
	return string(name[:min(len(name), maxNameLength)])
}
