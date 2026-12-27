package server_test

import (
	"net/http"
	"reflect"
	"testing"
)

func TestEnrollSendsIdentityAndReturnsCredential(t *testing.T) {
	url, requests := start(t, http.StatusCreated, enrolled)

	got, err := newClient(url).Enroll(t.Context())
	if err != nil {
		t.Fatalf("Enroll() error = %v, want nil", err)
	}
	if got != credential {
		t.Fatalf("Enroll() = %q, want %q", got, credential)
	}

	request := onlyRequest(t, requests)
	if request.method != http.MethodPost || request.path != "/agent/enroll" {
		t.Fatalf("request = %s %s, want POST /agent/enroll", request.method, request.path)
	}
	if contentType := request.header.Get("Content-Type"); contentType != "application/json" {
		t.Fatalf("Content-Type = %q, want application/json", contentType)
	}
	want := map[string]any{
		"enrollmentKey": "test-enrollment-key-0123456789-abcdef",
		"machineId":     "abababababababababababababababababababababababababababababababab",
		"name":          "TRN-LT-0142",
		"platform":      "macos",
		"agentVersion":  "0.1.0",
	}
	if fields := request.fields(t); !reflect.DeepEqual(fields, want) {
		t.Fatalf("body = %v, want %v", fields, want)
	}
}

func TestEnrollRefusesUnusableAnswer(t *testing.T) {
	tests := map[string]string{
		"no body":              "",
		"not JSON":             answerMarker,
		"cut short":            `{"computerId":"` + answerMarker + `","credential":"` + credential + `"`,
		"trailing data":        enrolled + answerMarker,
		"credential missing":   `{"computerId":"` + answerMarker + `"}`,
		"credential empty":     `{"computerId":"` + answerMarker + `","credential":""}`,
		"credential null":      `{"computerId":"` + answerMarker + `","credential":null}`,
		"credential in a list": `{"computerId":"` + answerMarker + `","credential":["` + credential + `"]}`,
	}
	for name, answer := range tests {
		t.Run(name, func(t *testing.T) {
			url, _ := start(t, http.StatusCreated, answer)
			got, err := newClient(url).Enroll(t.Context())
			wantFailure(t, err)
			if got != "" {
				t.Fatalf("Enroll() = %q with an error, want no credential", got)
			}
		})
	}
}
