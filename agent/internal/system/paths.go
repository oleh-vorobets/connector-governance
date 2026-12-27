// Package system answers what differs between computers: paths, identity, and the run lock.
package system

import "path/filepath"

type Paths struct {
	Settings string
	State    string
	// PolicyBase is protected by the operating system; the agent manages PolicyName below it.
	PolicyBase string
	PolicyName string
}

// PathsFor puts every path under root when root is not empty.
func PathsFor(goos, programData, root string) Paths {
	if goos == "windows" {
		if root != "" {
			programData = programData[len(filepath.VolumeName(programData)):]
		}
		data := filepath.Join(root, programData)
		return Paths{
			Settings:   filepath.Join(data, "ConnectorAgent", "settings.json"),
			State:      filepath.Join(data, "ConnectorAgent", "state.json"),
			PolicyBase: data,
			PolicyName: "OpenAI/Codex",
		}
	}
	stateFolder := "/var/lib/connector-agent"
	if goos == "darwin" {
		stateFolder = "/Library/Application Support/ConnectorAgent"
	}
	return Paths{
		Settings:   filepath.Join(root, "/etc/connector-agent/settings.json"),
		State:      filepath.Join(root, stateFolder, "state.json"),
		PolicyBase: filepath.Join(root, "/etc"),
		PolicyName: "codex",
	}
}
