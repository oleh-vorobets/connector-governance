package policy_test

import (
	"strings"
	"testing"

	"connector-agent/internal/policy"
)

const (
	validDigest = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
	digestField = `"digest":"` + validDigest + `",`
)

var malformedDigests = map[string]string{
	"uppercase":            strings.ToUpper(validDigest),
	"one uppercase letter": validDigest[:63] + "F",
	"63 characters":        validDigest[:63],
	"65 characters":        validDigest + "0",
	"not hex":              validDigest[:63] + "g",
	"leading space":        " " + validDigest,
	"trailing space":       validDigest + " ",
	"trailing newline":     validDigest + "\n",
	"space within 64":      validDigest[:63] + " ",
}

func TestParseRefusesDigest(t *testing.T) {
	fields := map[string]string{
		"missing":  "",
		"null":     `"digest":null,`,
		"empty":    `"digest":"",`,
		"a number": `"digest":1,`,
		"a list":   `"digest":["` + validDigest + `"],`,
	}
	for name, digest := range malformedDigests {
		fields[name] = `"digest":"` + strings.ReplaceAll(digest, "\n", `\n`) + `",`
	}
	for name, field := range fields {
		t.Run(name, func(t *testing.T) {
			_, err := policy.Parse([]byte(`{` + field + `"version":1,"files":[` + validFile + `]}`))
			wantInvalid(t, err)
		})
	}
}

func TestValidateAcceptsDigest(t *testing.T) {
	for name, digest := range map[string]string{"none": "", "well formed": validDigest} {
		t.Run(name, func(t *testing.T) {
			candidate := withPaths()
			candidate.Digest = digest
			if err := candidate.Validate(); err != nil {
				t.Fatalf("Validate() = %v, want nil", err)
			}
		})
	}
}

func TestValidateRefusesDigest(t *testing.T) {
	for name, digest := range malformedDigests {
		t.Run(name, func(t *testing.T) {
			candidate := withPaths()
			candidate.Digest = digest
			wantInvalid(t, candidate.Validate())
		})
	}
}

func TestBlockingHasNoDigest(t *testing.T) {
	if got := policy.Blocking().Digest; got != "" {
		t.Fatalf("Blocking().Digest = %q, want none", got)
	}
}
