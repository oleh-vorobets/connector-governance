package settings_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"connector-agent/internal/settings"
)

const (
	enrollmentKey = "enrollment-key-that-must-stay-secret"
	serverURL     = "https://agents.example.com"
)

func document(t *testing.T, url, key string) string {
	t.Helper()
	data, err := json.Marshal(map[string]string{"serverUrl": url, "enrollmentKey": key})
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func write(t *testing.T, contents string, mode os.FileMode) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "settings.json")
	if err := os.WriteFile(path, []byte(contents), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, mode); err != nil {
		t.Fatal(err)
	}
	return path
}

func assertLoads(t *testing.T, path, wantURL string) {
	t.Helper()
	got, err := settings.Load(path)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	want := settings.Settings{ServerURL: wantURL, EnrollmentKey: enrollmentKey}
	if got != want {
		t.Errorf("Load = %+v, want %+v", got, want)
	}
}

func assertRefused(t *testing.T, path string) {
	t.Helper()
	_, err := settings.Load(path)
	if err == nil {
		t.Fatal("Load accepted the file, want an error")
	}
	if strings.Contains(err.Error(), enrollmentKey) {
		t.Errorf("the error contains the enrollment key: %v", err)
	}
}

func TestLoadAcceptsServerURL(t *testing.T) {
	urls := []string{
		"https://agents.example.com",
		"https://agents.example.com:8443",
		"https://agents.example.com/governance/api",
		"https://agents.example.com:8443/governance/api",
		"http://localhost",
		"http://localhost:3000",
		"http://127.0.0.1",
		"http://127.0.0.1:3000",
		"http://127.255.255.254:8080",
		"http://[::1]",
		"http://[::1]:3000",
	}
	for _, url := range urls {
		t.Run(url, func(t *testing.T) {
			assertLoads(t, write(t, document(t, url, enrollmentKey), 0o600), url)
		})
	}
}

func TestLoadRefusesServerURL(t *testing.T) {
	tests := []struct{ name, url string }{
		{"http to another host", "http://agents.example.com"},
		{"http to a host that starts with localhost", "http://localhost.example.com"},
		{"http to a host that starts with a loopback address", "http://127.0.0.1.example.com"},
		{"http to an address outside 127.0.0.0/8", "http://128.0.0.1:3000"},
		{"http to a private address", "http://10.0.0.1:3000"},
		{"http to another IPv6 address", "http://[::2]:3000"},
		{"ftp", "ftp://agents.example.com"},
		{"ftp to localhost", "ftp://localhost"},
		{"no scheme", "agents.example.com"},
		{"only slashes before the host", "//agents.example.com"},
		{"no host", "https://"},
		{"path without a host", "https:///governance"},
		{"port without a host", "https://:8443"},
		{"user name", "https://admin@agents.example.com"},
		{"user name and password", "https://admin:" + enrollmentKey + "@agents.example.com"},
		{"localhost as a user name", "http://localhost@agents.example.com"},
		{"query", "https://agents.example.com?key=" + enrollmentKey},
		{"fragment", "https://agents.example.com#top"},
		{"empty", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assertRefused(t, write(t, document(t, tt.url, enrollmentKey), 0o600))
		})
	}
}

func TestLoadRefusesContents(t *testing.T) {
	valid := document(t, serverURL, enrollmentKey)
	tests := []struct{ name, contents string }{
		{"empty enrollment key", document(t, serverURL, "")},
		{"no enrollment key", `{"serverUrl":"` + serverURL + `"}`},
		{"no server URL", `{"enrollmentKey":"` + enrollmentKey + `"}`},
		{"empty file", ""},
		{"truncated JSON", strings.TrimSuffix(valid, "}")},
		{"text after the JSON", valid + "}"},
		{"not JSON", "enrollmentKey=" + enrollmentKey},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assertRefused(t, write(t, tt.contents, 0o600))
		})
	}
}

func TestLoadRefusesMissingFile(t *testing.T) {
	assertRefused(t, filepath.Join(t.TempDir(), "settings.json"))
}

func TestLoadAcceptsFileOnlyItsOwnerCanWrite(t *testing.T) {
	for _, mode := range []os.FileMode{0o600, 0o640, 0o644} {
		t.Run(mode.String(), func(t *testing.T) {
			assertLoads(t, write(t, document(t, serverURL, enrollmentKey), mode), serverURL)
		})
	}
}

func TestLoadRefusesFileOthersCanWrite(t *testing.T) {
	for _, mode := range []os.FileMode{0o666, 0o620, 0o602} {
		t.Run(mode.String(), func(t *testing.T) {
			assertRefused(t, write(t, document(t, serverURL, enrollmentKey), mode))
		})
	}
}

func TestLoadRefusesFileOfAnotherOwner(t *testing.T) {
	if os.Geteuid() != 0 {
		t.Skip("only root can change the owner of a file")
	}
	path := write(t, document(t, serverURL, enrollmentKey), 0o600)
	if err := os.Chown(path, 12345, -1); err != nil {
		t.Fatal(err)
	}
	assertRefused(t, path)
}
