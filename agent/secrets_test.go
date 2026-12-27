package main

import "testing"

// Every command in these tests is checked for secrets; these are the failures that handle one.
func TestFailuresDoNotRevealSecrets(t *testing.T) {
	refused := testPolicy(14)
	refused.Files[0].Path = "../requirements.toml"
	for _, tt := range []struct {
		name    string
		prepare func(t *testing.T, c computer)
	}{
		{"damaged settings", func(t *testing.T, c computer) {
			c.put(t, settingsFile, `{"enrollmentKey": "`+enrollmentKey+`", `+enrollmentKey, 0o600)
		}},
		{"refused enrollment key", func(t *testing.T, c computer) {
			s := newFakeServer(t, testPolicy(14))
			s.key = "the-key-of-another-company-0123456789"
			c.install(t, s.url)
		}},
		{"refused policy", func(t *testing.T, c computer) {
			c.install(t, newFakeServer(t, refused).url)
		}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			c := newComputer(t)
			tt.prepare(t, c)

			command(t, "once", "--root", c.root).expectCode(t, 1)
		})
	}
}
