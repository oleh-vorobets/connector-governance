// Package server speaks the agent protocol, docs/specs/agent-protocol.md.
package server

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"time"
)

const (
	requestTimeout = time.Minute
	maxAnswerSize  = 16 << 20
)

var ErrUnauthorized = errors.New("the server does not accept this secret")

type Identity struct {
	MachineID, Name, Platform, AgentVersion string
}

type Client struct {
	serverURL     string
	enrollmentKey string
	identity      Identity
	http          *http.Client
}

func New(serverURL, enrollmentKey string, identity Identity) *Client {
	return &Client{
		serverURL:     serverURL,
		enrollmentKey: enrollmentKey,
		identity:      identity,
		http: &http.Client{
			Timeout: requestTimeout,
			// A redirect could carry the enrollment key to another address.
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
	}
}

func (c *Client) post(ctx context.Context, path, credential string, wantStatus int, body, answer any) error {
	target, err := url.JoinPath(c.serverURL, path)
	if err != nil {
		return errors.New("the server address is not valid")
	}
	encoded, err := json.Marshal(body)
	if err != nil {
		return err
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, target, bytes.NewReader(encoded))
	if err != nil {
		return errors.New("the server address is not valid")
	}
	request.Header.Set("Content-Type", "application/json")
	if credential != "" {
		request.Header.Set("Authorization", "Bearer "+credential)
	}
	response, err := c.http.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode == http.StatusUnauthorized {
		return ErrUnauthorized
	}
	if response.StatusCode != wantStatus {
		return fmt.Errorf("the server answered with status %d", response.StatusCode)
	}
	raw, err := io.ReadAll(io.LimitReader(response.Body, maxAnswerSize+1))
	if err != nil {
		return fmt.Errorf("reading the server's answer: %w", err)
	}
	if len(raw) > maxAnswerSize {
		return errors.New("the server's answer is too large")
	}
	if json.Unmarshal(raw, answer) != nil {
		return errors.New("the server's answer is not in the agreed format")
	}
	return nil
}
