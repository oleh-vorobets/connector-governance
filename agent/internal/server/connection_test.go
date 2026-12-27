package server_test

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func wantPromptFailure(t *testing.T, done <-chan error) {
	t.Helper()
	select {
	case err := <-done:
		wantFailure(t, err)
	case <-time.After(5 * time.Second):
		t.Fatal("call still running 5 seconds after its context was cancelled")
	}
}

func TestCancelledContextStopsCall(t *testing.T) {
	stalls := map[string]func(http.ResponseWriter, call){
		"before the answer": func(http.ResponseWriter, call) {},
		"inside the answer": func(w http.ResponseWriter, call call) {
			w.WriteHeader(call.success)
			_, _ = io.WriteString(w, call.answer[:5])
			_ = http.NewResponseController(w).Flush()
		},
	}
	for _, call := range calls {
		for name, stall := range stalls {
			t.Run(call.name+" "+name, func(t *testing.T) {
				stalled := make(chan struct{}, 1)
				release := make(chan struct{})
				url := startHandler(t, func(w http.ResponseWriter, r *http.Request) {
					_, _ = io.Copy(io.Discard, r.Body)
					stall(w, call)
					stalled <- struct{}{}
					<-release
				})
				t.Cleanup(func() { close(release) })

				ctx, cancel := context.WithCancel(t.Context())
				defer cancel()
				done := make(chan error, 1)
				go func() { done <- call.do(ctx, newClient(url)) }()

				select {
				case <-stalled:
				case err := <-done:
					t.Fatalf("call ended before its context was cancelled: %v", err)
				case <-time.After(5 * time.Second):
					t.Fatal("server received no request")
				}
				cancel()
				wantPromptFailure(t, done)
			})
		}
	}
}

func TestContextCancelledBeforeCall(t *testing.T) {
	for _, call := range calls {
		t.Run(call.name, func(t *testing.T) {
			url, _ := start(t, call.success, call.answer)
			ctx, cancel := context.WithCancel(t.Context())
			cancel()
			done := make(chan error, 1)
			go func() { done <- call.do(ctx, newClient(url)) }()
			wantPromptFailure(t, done)
		})
	}
}

func TestUnreachableServer(t *testing.T) {
	for _, call := range calls {
		t.Run(call.name, func(t *testing.T) {
			backend := httptest.NewServer(http.NotFoundHandler())
			backend.Close()
			wantFailure(t, call.do(t.Context(), newClient(backend.URL)))
		})
	}
}
