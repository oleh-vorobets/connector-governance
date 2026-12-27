package policy_test

import (
	"errors"
	"strings"
	"testing"

	"connector-agent/internal/policy"
)

const rules = "allow_managed_hooks_only = true\n"

func withPaths(paths ...string) policy.Policy {
	files := []policy.File{{Path: "requirements.toml", Contents: rules}}
	for _, path := range paths {
		files = append(files, policy.File{Path: path, Contents: "x"})
	}
	return policy.Policy{Version: 1, Files: files}
}

func wantInvalid(t *testing.T, err error) {
	t.Helper()
	if !errors.Is(err, policy.ErrInvalid) {
		t.Fatalf("error = %v, want one matching ErrInvalid", err)
	}
}

func TestCopySuffix(t *testing.T) {
	if policy.CopySuffix != ".before-connector-agent" {
		t.Fatalf("CopySuffix = %q", policy.CopySuffix)
	}
}

func TestValidateAccepts(t *testing.T) {
	tests := map[string]policy.Policy{
		"only requirements.toml":         withPaths(),
		"nested path":                    withPaths("marketplace/plugins/slack/.mcp.json"),
		"dotfile":                        withPaths(".mcp.json"),
		"folder starting with a dot":     withPaths(".agents/plugins/marketplace.json"),
		"dots and spaces inside a part":  withPaths("my files/v1.2/a..b.toml"),
		"files in one folder":            withPaths("a/b", "a/c"),
		"names sharing a prefix":         withPaths("a/b", "a/bc", "ab"),
		"same name in different folders": withPaths("a/x", "b/x"),
		"requirements.toml also nested":  withPaths("a/requirements.toml"),
		"copy suffix in the middle":      withPaths("a.before-connector-agent.toml"),
		"requirements.toml listed last":  {Version: 1, Files: []policy.File{{Path: "a", Contents: "x"}, {Path: "requirements.toml", Contents: rules}}},
		"version 0":                      {Version: 0, Files: []policy.File{{Path: "requirements.toml", Contents: rules}}},
		"empty contents in another file": {Version: 1, Files: []policy.File{{Path: "requirements.toml", Contents: rules}, {Path: "a", Contents: ""}}},
		"blank contents in another file": {Version: 1, Files: []policy.File{{Path: "requirements.toml", Contents: rules}, {Path: "a", Contents: " \n"}}},
	}
	for name, candidate := range tests {
		t.Run(name, func(t *testing.T) {
			if err := candidate.Validate(); err != nil {
				t.Fatalf("Validate() = %v, want nil", err)
			}
		})
	}
}

func TestValidateRefusesPolicy(t *testing.T) {
	one := func(version int, path, contents string) policy.Policy {
		return policy.Policy{Version: version, Files: []policy.File{{Path: path, Contents: contents}}}
	}
	tests := map[string]policy.Policy{
		"zero value":                          {},
		"no files":                            {Version: 1, Files: []policy.File{}},
		"no requirements.toml":                one(1, "other.toml", rules),
		"requirements.toml in another case":   one(1, "Requirements.toml", rules),
		"requirements.toml only in a folder":  one(1, "a/requirements.toml", rules),
		"requirements.toml empty":             one(1, "requirements.toml", ""),
		"requirements.toml only whitespace":   one(1, "requirements.toml", " \t\r\n\n"),
		"negative version":                    one(-1, "requirements.toml", rules),
		"same path twice":                     withPaths("a/b", "a/b"),
		"requirements.toml twice":             withPaths("requirements.toml"),
		"requirements.toml twice, other case": withPaths("REQUIREMENTS.toml"),
		"same path in another case":           withPaths("a/File", "A/file"),
		"file is a folder of a later path":    withPaths("a", "a/b"),
		"file is a folder of an earlier path": withPaths("a/b", "a"),
		"folder several levels up":            withPaths("a/b/c/d", "a/b"),
		"folder in another case":              withPaths("A", "a/b"),
		"folder with a sibling between":       withPaths("a", "a-b", "a/b"),
		"requirements.toml as a folder":       withPaths("requirements.toml/a"),
	}
	for name, candidate := range tests {
		t.Run(name, func(t *testing.T) {
			wantInvalid(t, candidate.Validate())
		})
	}
}

func TestValidateRefusesPath(t *testing.T) {
	tests := map[string]string{
		"empty":                        "",
		"absolute":                     "/etc/passwd",
		"only a slash":                 "/",
		"empty part":                   "a//b",
		"trailing slash":               "a/",
		"dot":                          ".",
		"leading dot part":             "./a",
		"dot part":                     "a/./b",
		"parent":                       "..",
		"leading parent part":          "../a",
		"parent part":                  "a/../b",
		"trailing parent part":         "a/..",
		"backslash":                    `a\b`,
		"backslash parent":             `..\a`,
		"drive letter":                 "C:/a",
		"alternate data stream":        "a.toml:stream",
		"NUL":                          "a\x00b",
		"newline":                      "a\nb",
		"tab":                          "a\tb",
		"last C0 control":              "a\x1fb",
		"DEL":                          "a\x7fb",
		"file ending in a dot":         "a/b.",
		"folder ending in a dot":       "a./b",
		"three dots":                   "a/.../b",
		"file ending in a space":       "a/b ",
		"folder ending in a space":     "a /b",
		"only a space":                 " ",
		"requirements.toml with a dot": "requirements.toml.",
		"kept original":                "requirements.toml.before-connector-agent",
		"kept original, other case":    "a.Before-Connector-AGENT",
		"kept original in a folder":    "a/b.before-connector-agent",
		"folder named like a copy":     "a.before-connector-agent/b",
		"only the copy suffix":         ".before-connector-agent",
	}
	for name, path := range tests {
		t.Run(name, func(t *testing.T) {
			wantInvalid(t, withPaths(path).Validate())
		})
	}
}

func TestValidateErrorsHideContents(t *testing.T) {
	const secret = "PRIVATE-CONTENTS"
	tests := map[string][]policy.File{
		"no requirements.toml": {{Path: "a", Contents: secret}},
		"bad path":             {{Path: "requirements.toml", Contents: secret}, {Path: "../a", Contents: secret}},
		"same path twice":      {{Path: "requirements.toml", Contents: secret}, {Path: "requirements.toml", Contents: secret}},
		"file used as folder":  {{Path: "requirements.toml", Contents: secret}, {Path: "a", Contents: secret}, {Path: "a/b", Contents: secret}},
		"empty requirements":   {{Path: "requirements.toml"}, {Path: "a", Contents: secret}},
	}
	for name, files := range tests {
		t.Run(name, func(t *testing.T) {
			err := policy.Policy{Version: 1, Files: files}.Validate()
			wantInvalid(t, err)
			if strings.Contains(err.Error(), secret) {
				t.Fatalf("error text contains file contents: %v", err)
			}
		})
	}
}

func TestBlockingIsValid(t *testing.T) {
	if err := policy.Blocking().Validate(); err != nil {
		t.Fatalf("Blocking().Validate() = %v, want nil", err)
	}
}
