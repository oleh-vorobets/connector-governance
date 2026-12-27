package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"regexp"
	"sync"
	"testing"

	"connector-agent/internal/policy"
)

var machineIDFormat = regexp.MustCompile(`^[0-9a-f]{64}$`)

// fakeServer follows docs/specs/agent-protocol.md and serves one policy.
type fakeServer struct {
	url    string
	policy policy.Policy

	mu          sync.Mutex
	key         string
	enrollments []map[string]any
}

func newFakeServer(t *testing.T, p policy.Policy) *fakeServer {
	t.Helper()
	s := &fakeServer{policy: p, key: enrollmentKey}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /agent/enroll", s.enroll)
	mux.HandleFunc("POST /agent/check-in", s.checkIn)
	listener := httptest.NewServer(mux)
	t.Cleanup(listener.Close)
	s.url = listener.URL
	return s
}

func (s *fakeServer) enroll(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || !validEnrollment(body) {
		respond(w, http.StatusBadRequest, map[string]any{"message": "Bad Request"})
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.enrollments = append(s.enrollments, body)
	if body["enrollmentKey"] != s.key {
		respond(w, http.StatusUnauthorized, map[string]any{"message": "Unauthorized"})
		return
	}
	respond(w, http.StatusCreated, map[string]any{"computerId": "computer-1", "credential": issuedCredential})
}

func validEnrollment(body map[string]any) bool {
	id, _ := body["machineId"].(string)
	name, _ := body["name"].(string)
	version, _ := body["agentVersion"].(string)
	platform := body["platform"]
	return machineIDFormat.MatchString(id) &&
		len(name) >= 1 && len(name) <= 255 &&
		len(version) >= 1 && len(version) <= 32 &&
		(platform == "windows" || platform == "macos" || platform == "linux")
}

func (s *fakeServer) checkIn(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Authorization") != "Bearer "+issuedCredential {
		respond(w, http.StatusUnauthorized, map[string]any{"message": "Unauthorized"})
		return
	}
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		respond(w, http.StatusBadRequest, map[string]any{"message": "Bad Request"})
		return
	}
	answer := map[string]any{"policy": nil, "checkInSeconds": 60}
	if body["appliedDigest"] != s.policy.Digest {
		files := []map[string]any{}
		for _, file := range s.policy.Files {
			files = append(files, map[string]any{"path": file.Path, "contents": file.Contents})
		}
		answer["policy"] = map[string]any{
			"version": s.policy.Version, "digest": s.policy.Digest, "files": files,
		}
	}
	respond(w, http.StatusOK, answer)
}

func respond(w http.ResponseWriter, status int, answer any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(answer)
}

// enrolled returns every enrollment so far and fails unless there were want.
func (s *fakeServer) enrolled(t *testing.T, want int) []map[string]any {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.enrollments) != want {
		t.Fatalf("enrollments = %d, want %d", len(s.enrollments), want)
	}
	return s.enrollments
}
