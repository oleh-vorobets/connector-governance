// Package settings reads what the installer wrote: where the server is and how to enroll.
package settings

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/netip"
	"net/url"
	"os"
	"strings"

	"connector-agent/internal/osfile"
)

type Settings struct {
	ServerURL     string `json:"serverUrl"`
	EnrollmentKey string `json:"enrollmentKey"`
}

func Load(path string) (Settings, error) {
	raw, err := read(path)
	if err != nil {
		return Settings{}, fmt.Errorf("reading settings: %w", err)
	}
	var loaded Settings
	if json.Unmarshal(raw, &loaded) != nil {
		return Settings{}, errors.New("settings are not valid JSON")
	}
	if strings.TrimSpace(loaded.EnrollmentKey) == "" {
		return Settings{}, errors.New("settings have no enrollmentKey")
	}
	if err := checkServerURL(loaded.ServerURL); err != nil {
		return Settings{}, err
	}
	return loaded, nil
}

func read(path string) ([]byte, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil {
		return nil, err
	}
	if !osfile.Trusted(info) {
		return nil, fmt.Errorf("%s can be written by other accounts", path)
	}
	return io.ReadAll(file)
}

// The errors leave the address out: it may hold a password by mistake.
func checkServerURL(raw string) error {
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Hostname() == "" {
		return errors.New("serverUrl is not a full address")
	}
	if parsed.User != nil || parsed.RawQuery != "" || parsed.ForceQuery || parsed.Fragment != "" {
		return errors.New("serverUrl must have no user, query, or fragment")
	}
	if parsed.Scheme == "https" || parsed.Scheme == "http" && isLocal(parsed.Hostname()) {
		return nil
	}
	return errors.New("serverUrl must use HTTPS")
}

func isLocal(host string) bool {
	if host == "localhost" {
		return true
	}
	address, err := netip.ParseAddr(host)
	return err == nil && address.IsLoopback()
}
