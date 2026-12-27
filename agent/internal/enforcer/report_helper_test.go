package enforcer_test

import (
	"testing"
	"time"

	"connector-agent/internal/policy"
)

type checkIn struct {
	credential string
	body       map[string]any
}

func (c checkIn) expect(t *testing.T, key string, want any) {
	t.Helper()
	if number, ok := want.(int); ok {
		want = float64(number)
	}
	if got, present := c.body[key]; !present || got != want {
		t.Errorf("check-in %s = %v (present: %t), want %v", key, got, present, want)
	}
}

func (c checkIn) restoredAt(t *testing.T) *time.Time {
	t.Helper()
	text, _ := c.body["restoredAt"].(string)
	if text == "" {
		return nil
	}
	at, err := time.Parse(time.RFC3339Nano, text)
	if err != nil {
		t.Fatalf("restoredAt is not an ISO time: %v", err)
	}
	return &at
}

// expectApplied checks both values that name the applied policy. They are null when it is nil.
func (c checkIn) expectApplied(t *testing.T, applied *policy.Policy) {
	t.Helper()
	if applied == nil {
		c.expect(t, "appliedVersion", nil)
		c.expect(t, "appliedDigest", nil)
		return
	}
	c.expect(t, "appliedVersion", applied.Version)
	c.expect(t, "appliedDigest", applied.Digest)
}
