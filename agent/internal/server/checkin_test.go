package server_test

import (
	"net/http"
	"reflect"
	"testing"
	"time"

	"connector-agent/internal/server"
)

func TestCheckInSendsReport(t *testing.T) {
	const digest = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
	version := func(value int) *int { return &value }
	tests := map[string]struct {
		report server.Report
		want   map[string]any
	}{
		"nothing to report": {
			report: server.Report{},
			want:   map[string]any{"appliedVersion": nil, "appliedDigest": nil, "failure": nil},
		},
		"version 0 applied": {
			report: server.Report{AppliedVersion: version(0), AppliedDigest: digest},
			want:   map[string]any{"appliedVersion": 0.0, "appliedDigest": digest, "failure": nil},
		},
		"write failed": {
			report: server.Report{AppliedVersion: version(13), AppliedDigest: digest, Failure: "write_failed"},
			want:   map[string]any{"appliedVersion": 13.0, "appliedDigest": digest, "failure": "write_failed"},
		},
		"invalid policy": {
			report: server.Report{Failure: "invalid_policy"},
			want:   map[string]any{"appliedVersion": nil, "appliedDigest": nil, "failure": "invalid_policy"},
		},
	}
	for name, test := range tests {
		t.Run(name, func(t *testing.T) {
			url, requests := start(t, http.StatusOK, upToDate)
			if _, err := newClient(url).CheckIn(t.Context(), credential, test.report); err != nil {
				t.Fatalf("CheckIn() error = %v, want nil", err)
			}

			request := onlyRequest(t, requests)
			if request.method != http.MethodPost || request.path != "/agent/check-in" {
				t.Fatalf("request = %s %s, want POST /agent/check-in", request.method, request.path)
			}
			if got := request.header.Get("Authorization"); got != "Bearer test-credential-0123456789" {
				t.Fatalf("Authorization = %q, want the credential as a bearer token", got)
			}
			test.want["agentVersion"] = "0.1.0"
			test.want["name"] = "TRN-LT-0142"
			test.want["restoredAt"] = nil
			if fields := request.fields(t); !reflect.DeepEqual(fields, test.want) {
				t.Fatalf("body = %v, want %v", fields, test.want)
			}
		})
	}
}

func TestCheckInSendsRestoredAtInUTC(t *testing.T) {
	url, requests := start(t, http.StatusOK, upToDate)
	restoredAt := time.Date(2026, 7, 1, 1, 30, 15, 0, time.FixedZone("UTC+3", 3*60*60))

	if _, err := newClient(url).CheckIn(t.Context(), credential, server.Report{RestoredAt: &restoredAt}); err != nil {
		t.Fatalf("CheckIn() error = %v, want nil", err)
	}

	text, _ := onlyRequest(t, requests).fields(t)["restoredAt"].(string)
	sent, err := time.Parse(time.RFC3339, text)
	if err != nil {
		t.Fatalf("restoredAt = %q, want an ISO 8601 time", text)
	}
	if _, offset := sent.Zone(); offset != 0 {
		t.Fatalf("restoredAt = %q, want it in UTC", text)
	}
	if want := time.Date(2026, 6, 30, 22, 30, 15, 0, time.UTC); !sent.Equal(want) {
		t.Fatalf("restoredAt = %q, want the moment %s", text, want)
	}
}

func TestCheckInReturnsAnswer(t *testing.T) {
	const policy = `{"version":14,"digest":"9ab0","files":[{"path":"requirements.toml","contents":"a = 1"}]}`
	tests := map[string]struct {
		answer  string
		policy  string
		seconds int
	}{
		"policy":                {`{"policy":` + policy + `,"checkInSeconds":60}`, policy, 60},
		"policy null":           {`{"policy":null,"checkInSeconds":60}`, "", 60},
		"policy missing":        {`{"checkInSeconds":60}`, "", 60},
		"policy of odd fields":  {`{"policy":{"version":"x"},"checkInSeconds":60}`, `{"version":"x"}`, 60},
		"policy not an object":  {`{"policy":[1,"a"],"checkInSeconds":60}`, `[1,"a"]`, 60},
		"interval below limits": {`{"policy":null,"checkInSeconds":1}`, "", 1},
		"interval above limits": {`{"policy":null,"checkInSeconds":999999}`, "", 999999},
		"interval negative":     {`{"policy":null,"checkInSeconds":-5}`, "", -5},
	}
	for name, test := range tests {
		t.Run(name, func(t *testing.T) {
			url, _ := start(t, http.StatusOK, test.answer)
			got, err := newClient(url).CheckIn(t.Context(), credential, server.Report{})
			if err != nil {
				t.Fatalf("CheckIn() error = %v, want nil", err)
			}
			if string(got.Policy) != test.policy {
				t.Fatalf("Policy = %s, want %s", got.Policy, test.policy)
			}
			if test.policy == "" && got.Policy != nil {
				t.Fatalf("Policy = %#v, want nil", got.Policy)
			}
			if got.CheckInSeconds != test.seconds {
				t.Fatalf("CheckInSeconds = %d, want %d", got.CheckInSeconds, test.seconds)
			}
		})
	}
}
