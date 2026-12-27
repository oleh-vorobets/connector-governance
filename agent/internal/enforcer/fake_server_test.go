package enforcer_test

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"

	"connector-agent/internal/policy"
)

var storedCredential = credential(0)

func credential(n int) string {
	return base64.RawURLEncoding.EncodeToString(bytes.Repeat([]byte{byte(n + 100)}, 32))
}

// fakeServer follows docs/specs/agent-protocol.md. It knows storedCredential
// until an enrollment replaces it.
type fakeServer struct {
	url string

	mu          sync.Mutex
	known       string
	policy      any
	digest      string
	seconds     int
	enrollments int
	checkIns    []checkIn
	before      func(r *http.Request)
	override    func(checkIn int) (status int, answer any)
}

func newFakeServer(t *testing.T) *fakeServer {
	t.Helper()
	s := &fakeServer{known: storedCredential, seconds: 60}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /agent/enroll", s.enroll)
	mux.HandleFunc("POST /agent/check-in", s.checkIn)
	listener := httptest.NewServer(mux)
	t.Cleanup(listener.Close)
	s.url = listener.URL
	return s
}

func (s *fakeServer) set(change func()) {
	s.mu.Lock()
	defer s.mu.Unlock()
	change()
}

func (s *fakeServer) offer(p policy.Policy) {
	files := []map[string]any{}
	for _, f := range p.Files {
		files = append(files, map[string]any{"path": f.Path, "contents": f.Contents})
	}
	s.set(func() {
		s.policy = map[string]any{"version": p.Version, "digest": p.Digest, "files": files}
		s.digest = p.Digest
	})
}

// offerRaw serves the policy at every check-in, because it can never be applied.
func (s *fakeServer) offerRaw(policy string) {
	s.set(func() { s.policy, s.digest = json.RawMessage(policy), "" })
}

func (s *fakeServer) answerWith(override func(checkIn int) (int, any)) {
	s.set(func() { s.override = override })
}

func (s *fakeServer) beforeEach(before func(r *http.Request)) {
	s.set(func() { s.before = before })
}

func (s *fakeServer) receive(w http.ResponseWriter, r *http.Request) (map[string]any, bool) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "bad JSON", http.StatusBadRequest)
		return nil, false
	}
	s.mu.Lock()
	before := s.before
	s.mu.Unlock()
	if before != nil {
		before(r)
	}
	return body, true
}

func (s *fakeServer) enroll(w http.ResponseWriter, r *http.Request) {
	body, ok := s.receive(w, r)
	if !ok {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.enrollments++
	if body["enrollmentKey"] != enrollmentKey {
		respond(w, http.StatusUnauthorized, map[string]any{"message": "Unauthorized"})
		return
	}
	s.known = credential(s.enrollments)
	respond(w, http.StatusCreated, map[string]any{
		"computerId": fmt.Sprintf("computer-%d", s.enrollments), "credential": s.known,
	})
}

func (s *fakeServer) checkIn(w http.ResponseWriter, r *http.Request) {
	body, ok := s.receive(w, r)
	if !ok {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	var sent string
	fmt.Sscanf(r.Header.Get("Authorization"), "Bearer %s", &sent)
	s.checkIns = append(s.checkIns, checkIn{sent, body})
	if s.override != nil {
		if status, answer := s.override(len(s.checkIns)); status != 0 {
			respond(w, status, answer)
			return
		}
	}
	if sent != s.known {
		respond(w, http.StatusUnauthorized, map[string]any{"message": "Unauthorized"})
		return
	}
	answer := map[string]any{"policy": s.policy, "checkInSeconds": s.seconds}
	if body["appliedDigest"] == s.digest {
		answer["policy"] = nil
	}
	respond(w, http.StatusOK, answer)
}

func respond(w http.ResponseWriter, status int, answer any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(answer)
}

func (s *fakeServer) enrolled(t *testing.T, want int) {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.enrollments != want {
		t.Errorf("enrollments = %d, want %d", s.enrollments, want)
	}
}

// received returns every check-in so far and fails unless there were want.
func (s *fakeServer) received(t *testing.T, want int) []checkIn {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.checkIns) != want {
		t.Fatalf("check-ins = %d, want %d: %v", len(s.checkIns), want, s.checkIns)
	}
	return append([]checkIn(nil), s.checkIns...)
}
