package enforcer_test

import (
	"bytes"
	"log/slog"
	"strings"
	"sync"
	"testing"
	"time"
)

type logBuffer struct {
	mu   sync.Mutex
	text bytes.Buffer
}

func (b *logBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.text.Write(p)
}

func (b *logBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.text.String()
}

func TestLogsNeverContainSecretsOrPolicyContents(t *testing.T) {
	s := newFakeServer(t)
	p := testPolicy(1, "contents-of-the-good-policy")
	s.offer(p)
	c := newComputer(t, s.url)
	c.config.RepairEvery = 20 * time.Millisecond
	logs := &logBuffer{}
	c.config.Log = slog.New(slog.NewTextHandler(logs, &slog.HandlerOptions{Level: slog.LevelDebug}))
	w := c.steerWaits()
	stop := c.start(t)
	w.next(t)
	c.inForce(t, "after enrollment", p)

	c.writeFile(t, "requirements.toml", "contents-from-tampering")
	eventually(t, "the tampered file is repaired", func() bool { return c.config.Folder.Verify(p) == nil })

	for _, invalid := range []string{
		`{"version": 2, ` + offeredDigest + `, "files": [{"path": "../x", "contents": "contents-of-the-invalid-policy"}]}`,
		`{"version": 2, ` + offeredDigest + `, "files": "contents-of-the-invalid-policy"}`,
	} {
		s.offerRaw(invalid)
		w.proceed(t)
		w.next(t)
	}

	s.set(func() { s.known = "" })
	w.proceed(t)
	w.next(t)
	s.enrolled(t, 2)
	stop()

	text := logs.String()
	for name, secret := range map[string]string{
		"the enrollment key":    enrollmentKey,
		"the first credential":  credential(1),
		"the second credential": credential(2),
		"policy contents":       "contents-of-the-good-policy",
		"tampered contents":     "contents-from-tampering",
		"refused contents":      "contents-of-the-invalid-policy",
	} {
		if strings.Contains(text, secret) {
			t.Errorf("the log contains %s:\n%s", name, text)
		}
	}
}
