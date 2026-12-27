package policy_test

import (
	"reflect"
	"strings"
	"testing"

	"connector-agent/internal/policy"
)

const validFile = `{"path":"requirements.toml","contents":"a = 1"}`

func TestParseReadsPolicy(t *testing.T) {
	tests := map[string]struct {
		raw  string
		want policy.Policy
	}{
		"several files": {
			raw: `{` + digestField + `"version":14,"files":[` + validFile + `,{"path":"marketplace/plugins/slack/.mcp.json","contents":""}]}`,
			want: policy.Policy{Version: 14, Digest: validDigest, Files: []policy.File{
				{Path: "requirements.toml", Contents: "a = 1"},
				{Path: "marketplace/plugins/slack/.mcp.json", Contents: ""},
			}},
		},
		"version 0": {
			raw:  `{` + digestField + `"version":0,"files":[` + validFile + `]}`,
			want: policy.Policy{Version: 0, Digest: validDigest, Files: []policy.File{{Path: "requirements.toml", Contents: "a = 1"}}},
		},
		"contents kept exactly": {
			raw:  `{` + digestField + `"version":1,"files":[{"path":"requirements.toml","contents":"\n a = \"\u0456\"\r\n\n"}]}`,
			want: policy.Policy{Version: 1, Digest: validDigest, Files: []policy.File{{Path: "requirements.toml", Contents: "\n a = \"\u0456\"\r\n\n"}}},
		},
		"unknown fields": {
			raw:  `{` + digestField + `"version":1,"note":{"a":[1]},"files":[{"path":"requirements.toml","contents":"a = 1","mode":420}]}`,
			want: policy.Policy{Version: 1, Digest: validDigest, Files: []policy.File{{Path: "requirements.toml", Contents: "a = 1"}}},
		},
	}
	for name, test := range tests {
		t.Run(name, func(t *testing.T) {
			got, err := policy.Parse([]byte(test.raw))
			if err != nil {
				t.Fatalf("Parse() error = %v, want nil", err)
			}
			if !reflect.DeepEqual(got, test.want) {
				t.Fatalf("Parse() = %+v, want %+v", got, test.want)
			}
		})
	}
}

func TestParseRefuses(t *testing.T) {
	valid := `{` + digestField + `"version":1,"files":[` + validFile + `]}`
	tests := map[string]string{
		"no input":               "",
		"not JSON":               "version = 1",
		"cut short":              valid[:len(valid)-1],
		"second value":           valid + valid,
		"trailing text":          valid + " x",
		"trailing brace":         valid + "}",
		"null":                   "null",
		"array":                  "[" + valid + "]",
		"string":                 `"policy"`,
		"empty object":           "{}",
		"version missing":        `{` + digestField + `"files":[` + validFile + `]}`,
		"version null":           `{` + digestField + `"version":null,"files":[` + validFile + `]}`,
		"version a string":       `{` + digestField + `"version":"1","files":[` + validFile + `]}`,
		"version a fraction":     `{` + digestField + `"version":1.5,"files":[` + validFile + `]}`,
		"version negative":       `{` + digestField + `"version":-1,"files":[` + validFile + `]}`,
		"files missing":          `{` + digestField + `"version":1}`,
		"files null":             `{` + digestField + `"version":1,"files":null}`,
		"files empty":            `{` + digestField + `"version":1,"files":[]}`,
		"files an object":        `{` + digestField + `"version":1,"files":` + validFile + `}`,
		"file null":              `{` + digestField + `"version":1,"files":[` + validFile + `,null]}`,
		"file a string":          `{` + digestField + `"version":1,"files":[` + validFile + `,"a"]}`,
		"path missing":           `{` + digestField + `"version":1,"files":[` + validFile + `,{"contents":"x"}]}`,
		"path null":              `{` + digestField + `"version":1,"files":[` + validFile + `,{"path":null,"contents":"x"}]}`,
		"path a number":          `{` + digestField + `"version":1,"files":[` + validFile + `,{"path":1,"contents":"x"}]}`,
		"contents missing":       `{` + digestField + `"version":1,"files":[` + validFile + `,{"path":"a"}]}`,
		"contents null":          `{` + digestField + `"version":1,"files":[` + validFile + `,{"path":"a","contents":null}]}`,
		"contents an object":     `{` + digestField + `"version":1,"files":[` + validFile + `,{"path":"a","contents":{}}]}`,
		"path out of the folder": `{` + digestField + `"version":1,"files":[` + validFile + `,{"path":"../a","contents":"x"}]}`,
		"path with a NUL":        `{` + digestField + `"version":1,"files":[` + validFile + `,{"path":"a\u0000","contents":"x"}]}`,
		"no requirements.toml":   `{` + digestField + `"version":1,"files":[{"path":"a","contents":"x"}]}`,
	}
	for name, raw := range tests {
		t.Run(name, func(t *testing.T) {
			_, err := policy.Parse([]byte(raw))
			wantInvalid(t, err)
		})
	}
}

func TestParseErrorsHideContents(t *testing.T) {
	const secret = "PRIVATE-CONTENTS"
	secretFile := `{"path":"requirements.toml","contents":"` + secret + `"}`
	tests := map[string]string{
		"trailing data":   `{` + digestField + `"version":1,"files":[` + secretFile + `]} "` + secret + `"`,
		"cut short":       `{` + digestField + `"version":1,"files":[{"path":"requirements.toml","contents":"` + secret,
		"bad escape":      `{` + digestField + `"version":1,"files":[{"path":"requirements.toml","contents":"` + secret + `\x"}]}`,
		"version missing": `{` + digestField + `"files":[` + secretFile + `]}`,
		"path missing":    `{` + digestField + `"version":1,"files":[{"contents":"` + secret + `"}]}`,
		"contents a list": `{` + digestField + `"version":1,"files":[{"path":"requirements.toml","contents":["` + secret + `"]}]}`,
		"bad path":        `{` + digestField + `"version":1,"files":[` + secretFile + `,{"path":"/a","contents":"` + secret + `"}]}`,
	}
	for name, raw := range tests {
		t.Run(name, func(t *testing.T) {
			_, err := policy.Parse([]byte(raw))
			wantInvalid(t, err)
			if strings.Contains(err.Error(), secret) {
				t.Fatalf("error text contains file contents: %v", err)
			}
		})
	}
}
