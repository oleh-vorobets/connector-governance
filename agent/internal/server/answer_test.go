package server_test

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"testing"

	"connector-agent/internal/server"
)

const mebibyte = 1 << 20

func TestServerURLForms(t *testing.T) {
	tests := map[string]string{"": "", "/": "", "/base": "/base", "/base/": "/base"}
	for _, call := range calls {
		for suffix, prefix := range tests {
			t.Run(call.name+" with suffix "+strconv.Quote(suffix), func(t *testing.T) {
				url, requests := start(t, call.success, call.answer)
				if err := call.do(t.Context(), newClient(url+suffix)); err != nil {
					t.Fatalf("error = %v, want nil", err)
				}
				if got, want := onlyRequest(t, requests).path, prefix+call.path; got != want {
					t.Fatalf("path = %s, want %s", got, want)
				}
			})
		}
	}
}

func TestUnauthorized(t *testing.T) {
	answers := map[string]string{
		"no body":        "",
		"text":           answerMarker,
		"repeats secret": `{"message":"` + answerMarker + enrollmentKey + credential + `"}`,
	}
	for _, call := range calls {
		for name, answer := range answers {
			t.Run(call.name+" "+name, func(t *testing.T) {
				url, _ := start(t, http.StatusUnauthorized, answer)
				err := call.do(t.Context(), newClient(url))
				wantFailure(t, err)
				if !errors.Is(err, server.ErrUnauthorized) {
					t.Fatalf("error = %v, want one matching ErrUnauthorized", err)
				}
			})
		}
	}
}

func TestOtherStatusIsAnError(t *testing.T) {
	statuses := map[string][]int{
		"Enroll":  {200, 204, 400, 403, 500},
		"CheckIn": {201, 204, 400, 403, 500},
	}
	for _, call := range calls {
		// The body would be a good answer, so only the status can cause the error.
		answer := strings.Replace(call.answer, "{", `{"message":"`+answerMarker+enrollmentKey+credential+`",`, 1)
		for _, status := range statuses[call.name] {
			t.Run(call.name+" "+strconv.Itoa(status), func(t *testing.T) {
				url, _ := start(t, status, answer)
				err := call.do(t.Context(), newClient(url))
				wantFailure(t, err)
				if errors.Is(err, server.ErrUnauthorized) {
					t.Fatalf("error = %v, want one that is not ErrUnauthorized", err)
				}
			})
		}
	}
}

func TestRedirectIsNotFollowed(t *testing.T) {
	for _, call := range calls {
		for _, status := range []int{301, 302, 307, 308} {
			t.Run(call.name+" "+strconv.Itoa(status), func(t *testing.T) {
				target, atTarget := start(t, call.success, call.answer)
				url := startHandler(t, func(w http.ResponseWriter, r *http.Request) {
					http.Redirect(w, r, target+r.URL.Path, status)
				})
				wantFailure(t, call.do(t.Context(), newClient(url)))
				if len(atTarget) != 0 {
					t.Fatalf("redirect target received %d requests, want 0", len(atTarget))
				}
			})
		}
	}
}

func TestAnswerSize(t *testing.T) {
	for _, call := range calls {
		withField := func(size int) string {
			return strings.Replace(call.answer, "{", `{"extra":"`+strings.Repeat("x", size)+`",`, 1)
		}
		t.Run(call.name+" 1 MiB", func(t *testing.T) {
			url, _ := start(t, call.success, withField(mebibyte))
			if err := call.do(t.Context(), newClient(url)); err != nil {
				t.Fatalf("error = %v, want nil", err)
			}
		})
		t.Run(call.name+" over 16 MiB", func(t *testing.T) {
			url, _ := start(t, call.success, withField(16*mebibyte))
			wantFailure(t, call.do(t.Context(), newClient(url)))
		})
		// Cut off at the limit, this answer would still be valid JSON.
		t.Run(call.name+" one byte over 16 MiB in trailing spaces", func(t *testing.T) {
			padding := strings.Repeat(" ", 16*mebibyte+1-len(call.answer))
			url, _ := start(t, call.success, call.answer+padding)
			wantFailure(t, call.do(t.Context(), newClient(url)))
		})
	}
}
