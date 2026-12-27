package system_test

import (
	"strings"
	"testing"

	"connector-agent/internal/system"
)

func TestPathsFor(t *testing.T) {
	tests := []struct {
		name, goos, programData, root string
		want                          system.Paths
	}{
		{"linux", "linux", "", "", system.Paths{
			Settings:   "/etc/connector-agent/settings.json",
			State:      "/var/lib/connector-agent/state.json",
			PolicyBase: "/etc",
			PolicyName: "codex",
		}},
		{"macOS", "darwin", "", "", system.Paths{
			Settings:   "/etc/connector-agent/settings.json",
			State:      "/Library/Application Support/ConnectorAgent/state.json",
			PolicyBase: "/etc",
			PolicyName: "codex",
		}},
		{"windows", "windows", "/ProgramData", "", system.Paths{
			Settings:   "/ProgramData/ConnectorAgent/settings.json",
			State:      "/ProgramData/ConnectorAgent/state.json",
			PolicyBase: "/ProgramData",
			PolicyName: "OpenAI/Codex",
		}},
		{"linux under a root", "linux", "", "/tmp/demo", system.Paths{
			Settings:   "/tmp/demo/etc/connector-agent/settings.json",
			State:      "/tmp/demo/var/lib/connector-agent/state.json",
			PolicyBase: "/tmp/demo/etc",
			PolicyName: "codex",
		}},
		{"macOS under a root", "darwin", "", "/tmp/demo", system.Paths{
			Settings:   "/tmp/demo/etc/connector-agent/settings.json",
			State:      "/tmp/demo/Library/Application Support/ConnectorAgent/state.json",
			PolicyBase: "/tmp/demo/etc",
			PolicyName: "codex",
		}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := system.PathsFor(tt.goos, tt.programData, tt.root); got != tt.want {
				t.Errorf("PathsFor = %+v, want %+v", got, tt.want)
			}
		})
	}
}

func TestPathsForWindowsUnderARoot(t *testing.T) {
	got := system.PathsFor("windows", "/ProgramData", "/tmp/demo")
	tests := []struct{ name, path, suffix string }{
		{"Settings", got.Settings, "/ConnectorAgent/settings.json"},
		{"State", got.State, "/ConnectorAgent/state.json"},
		{"PolicyBase", got.PolicyBase, ""},
	}
	for _, tt := range tests {
		if !strings.HasPrefix(tt.path, "/tmp/demo/") || !strings.HasSuffix(tt.path, tt.suffix) {
			t.Errorf("%s = %q, want a path under /tmp/demo ending in %q", tt.name, tt.path, tt.suffix)
		}
	}
	if got.PolicyName != "OpenAI/Codex" {
		t.Errorf("PolicyName = %q, want OpenAI/Codex", got.PolicyName)
	}
}
