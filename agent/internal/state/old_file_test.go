package state_test

import (
	"path/filepath"
	"testing"

	"connector-agent/internal/policy"
	"connector-agent/internal/state"
)

func TestLoadReadsAFileWrittenBeforeDigests(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	overwrite(t, path, []byte(`{
		"credential": "credential-that-must-stay-secret",
		"policy": {"version": 13, "files": [
			{"path": "requirements.toml", "contents": "applied-policy-contents"},
			{"path": "rules/default.rules", "contents": "rules"}]}}`))

	assertLoads(t, path, state.State{
		Credential: "credential-that-must-stay-secret",
		Policy: &policy.Policy{Version: 13, Digest: "", Files: []policy.File{
			{Path: "requirements.toml", Contents: "applied-policy-contents"},
			{Path: "rules/default.rules", Contents: "rules"},
		}},
	})
}
