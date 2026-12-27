// Package policy describes the set of files that puts the administrator's decision in force.
package policy

import (
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
)

const (
	// Requirements is the file every policy needs: it carries the restrictions.
	Requirements = "requirements.toml"
	// CopySuffix marks the originals the agent keeps.
	CopySuffix = ".before-connector-agent"
)

var ErrInvalid = errors.New("invalid policy")

//go:embed blocked/requirements.toml
var blockedRequirements string

type File struct {
	Path     string `json:"path"`
	Contents string `json:"contents"`
}

type Policy struct {
	Version int `json:"version"`
	// Digest is empty for the blocking policy and for one stored before policies had digests.
	Digest string `json:"digest,omitempty"`
	Files  []File `json:"files"`
}

// Blocking is the built-in policy that blocks every connector.
func Blocking() Policy {
	return Policy{Files: []File{{Path: Requirements, Contents: blockedRequirements}}}
}

// Parse decodes a policy from the server and validates it.
func Parse(raw []byte) (Policy, error) {
	var wire struct {
		Version *int   `json:"version"`
		Digest  string `json:"digest"`
		Files   []struct {
			Path     *string `json:"path"`
			Contents *string `json:"contents"`
		} `json:"files"`
	}
	if json.Unmarshal(raw, &wire) != nil {
		return Policy{}, fmt.Errorf("%w: not in the agreed format", ErrInvalid)
	}
	if wire.Version == nil {
		return Policy{}, fmt.Errorf("%w: no version", ErrInvalid)
	}
	if wire.Digest == "" {
		return Policy{}, fmt.Errorf("%w: no digest", ErrInvalid)
	}
	parsed := Policy{Version: *wire.Version, Digest: wire.Digest}
	for _, file := range wire.Files {
		if file.Path == nil || file.Contents == nil {
			return Policy{}, fmt.Errorf("%w: a file without path or contents", ErrInvalid)
		}
		parsed.Files = append(parsed.Files, File{Path: *file.Path, Contents: *file.Contents})
	}
	if err := parsed.Validate(); err != nil {
		return Policy{}, err
	}
	return parsed, nil
}

func (p Policy) Validate() error {
	if p.Version < 0 {
		return fmt.Errorf("%w: negative version", ErrInvalid)
	}
	if p.Digest != "" && !validDigest(p.Digest) {
		return fmt.Errorf("%w: malformed digest", ErrInvalid)
	}
	restricts := slices.ContainsFunc(p.Files, func(file File) bool {
		return file.Path == Requirements && strings.TrimSpace(file.Contents) != ""
	})
	if !restricts {
		return fmt.Errorf("%w: %s is missing or empty", ErrInvalid, Requirements)
	}
	return validatePaths(p.Files)
}

func validDigest(digest string) bool {
	raw, err := hex.DecodeString(digest)
	return err == nil && len(raw) == sha256.Size && digest == strings.ToLower(digest)
}
