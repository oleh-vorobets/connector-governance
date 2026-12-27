package server_test

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"connector-agent/internal/server"
)

const (
	enrollmentKey = "test-enrollment-key-0123456789-abcdef"
	credential    = "test-credential-0123456789"
	answerMarker  = "ANSWER-BODY-MARKER"
	enrolled      = `{"computerId":"computer-1","credential":"` + credential + `"}`
	upToDate      = `{"policy":null,"checkInSeconds":60}`
)

var identity = server.Identity{
	MachineID:    strings.Repeat("ab", 32),
	Name:         "TRN-LT-0142",
	Platform:     "macos",
	AgentVersion: "0.1.0",
}

type call struct {
	name    string
	path    string
	success int
	answer  string
	do      func(context.Context, *server.Client) error
}

var calls = []call{
	{"Enroll", "/agent/enroll", http.StatusCreated, enrolled, func(ctx context.Context, client *server.Client) error {
		_, err := client.Enroll(ctx)
		return err
	}},
	{"CheckIn", "/agent/check-in", http.StatusOK, upToDate, func(ctx context.Context, client *server.Client) error {
		_, err := client.CheckIn(ctx, credential, server.Report{})
		return err
	}},
}

type received struct {
	method string
	path   string
	header http.Header
	body   []byte
}

func (r received) fields(t *testing.T) map[string]any {
	t.Helper()
	var fields map[string]any
	if err := json.Unmarshal(r.body, &fields); err != nil {
		t.Fatalf("request body %q is not a JSON object: %v", r.body, err)
	}
	return fields
}

// start answers every request alike and reports the requests it received.
func start(t *testing.T, status int, answer string) (string, <-chan received) {
	t.Helper()
	requests := make(chan received, 10)
	return startHandler(t, func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		requests <- received{r.Method, r.URL.Path, r.Header, body}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_, _ = io.WriteString(w, answer)
	}), requests
}

func startHandler(t *testing.T, handler http.HandlerFunc) string {
	t.Helper()
	backend := httptest.NewServer(handler)
	t.Cleanup(backend.Close)
	return backend.URL
}

func newClient(serverURL string) *server.Client {
	return server.New(serverURL, enrollmentKey, identity)
}

func onlyRequest(t *testing.T, requests <-chan received) received {
	t.Helper()
	if len(requests) != 1 {
		t.Fatalf("server received %d requests, want 1", len(requests))
	}
	return <-requests
}

// wantFailure also checks the rule that holds for every error: its text gives nothing away.
func wantFailure(t *testing.T, err error) {
	t.Helper()
	if err == nil {
		t.Fatal("error = nil, want an error")
	}
	for _, private := range []string{enrollmentKey, credential, answerMarker} {
		if strings.Contains(err.Error(), private) {
			t.Fatalf("error text contains %q: %v", private, err)
		}
	}
}
