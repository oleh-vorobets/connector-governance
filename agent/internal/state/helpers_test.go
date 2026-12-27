package state_test

import (
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"connector-agent/internal/policy"
	"connector-agent/internal/state"
)

const (
	credential      = "credential-that-must-stay-secret"
	appliedContents = "applied-policy-contents"
	pendingContents = "pending-policy-contents"
)

func policyWith(version int, contents string) *policy.Policy {
	return &policy.Policy{
		Version: version,
		Digest:  fmt.Sprintf("%064x", version),
		Files:   []policy.File{{Path: "requirements.toml", Contents: contents}},
	}
}

func fullState() state.State {
	checkIn := time.Date(2026, 3, 4, 5, 6, 7, 89_000_000, time.UTC)
	restored := time.Date(2026, 3, 4, 4, 0, 0, 123_000_000, time.UTC)
	return state.State{
		Credential:  credential,
		Policy:      policyWith(13, appliedContents),
		Pending:     policyWith(14, pendingContents),
		LastCheckIn: &checkIn,
		RestoredAt:  &restored,
	}
}

func save(t *testing.T, path string, s state.State) {
	t.Helper()
	if err := state.Save(path, s); err != nil {
		t.Fatalf("Save: %v", err)
	}
}

func savedFile(t *testing.T, s state.State) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "state.json")
	save(t, path, s)
	return path
}

func assertLoads(t *testing.T, path string, want state.State) {
	t.Helper()
	got, err := state.Load(path)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if got.Credential != want.Credential {
		t.Errorf("Credential = %q, want %q", got.Credential, want.Credential)
	}
	if !reflect.DeepEqual(got.Policy, want.Policy) {
		t.Errorf("Policy = %+v, want %+v", got.Policy, want.Policy)
	}
	if !reflect.DeepEqual(got.Pending, want.Pending) {
		t.Errorf("Pending = %+v, want %+v", got.Pending, want.Pending)
	}
	assertSameTime(t, "LastCheckIn", got.LastCheckIn, want.LastCheckIn)
	assertSameTime(t, "RestoredAt", got.RestoredAt, want.RestoredAt)
}

func assertSameTime(t *testing.T, field string, got, want *time.Time) {
	t.Helper()
	if got == nil || want == nil {
		if got != want {
			t.Errorf("%s = %v, want %v", field, got, want)
		}
		return
	}
	if !got.Equal(*want) {
		t.Errorf("%s = %v, want %v", field, got, want)
	}
}

func assertMode(t *testing.T, path string, want os.FileMode) {
	t.Helper()
	info, err := os.Lstat(path)
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode() != want {
		t.Errorf("mode of %s = %v, want %v", path, info.Mode(), want)
	}
}

func assertNoSecrets(t *testing.T, err error) {
	t.Helper()
	for _, secret := range []string{credential, appliedContents, pendingContents} {
		if strings.Contains(err.Error(), secret) {
			t.Errorf("the error contains %q: %v", secret, err)
		}
	}
}
