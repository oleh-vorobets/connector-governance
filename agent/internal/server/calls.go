package server

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"
)

type Report struct {
	AppliedVersion *int
	// AppliedDigest is sent only together with AppliedVersion.
	AppliedDigest string
	Failure       string
	RestoredAt    *time.Time
}

type Answer struct {
	// Policy is nil when the computer already has the current one.
	Policy         json.RawMessage `json:"policy"`
	CheckInSeconds int             `json:"checkInSeconds"`
}

func (c *Client) Enroll(ctx context.Context) (string, error) {
	body := struct {
		EnrollmentKey string `json:"enrollmentKey"`
		MachineID     string `json:"machineId"`
		Name          string `json:"name"`
		Platform      string `json:"platform"`
		AgentVersion  string `json:"agentVersion"`
	}{c.enrollmentKey, c.identity.MachineID, c.identity.Name, c.identity.Platform, c.identity.AgentVersion}
	var answer struct {
		Credential string `json:"credential"`
	}
	if err := c.post(ctx, "agent/enroll", "", http.StatusCreated, body, &answer); err != nil {
		return "", fmt.Errorf("enrolling: %w", err)
	}
	if answer.Credential == "" {
		return "", errors.New("enrolling: the server sent no credential")
	}
	return answer.Credential, nil
}

func (c *Client) CheckIn(ctx context.Context, credential string, report Report) (Answer, error) {
	body := struct {
		AgentVersion   string     `json:"agentVersion"`
		Name           string     `json:"name"`
		AppliedVersion *int       `json:"appliedVersion"`
		AppliedDigest  *string    `json:"appliedDigest"`
		Failure        *string    `json:"failure"`
		RestoredAt     *time.Time `json:"restoredAt"`
	}{AgentVersion: c.identity.AgentVersion, Name: c.identity.Name, AppliedVersion: report.AppliedVersion}
	if report.AppliedVersion != nil {
		body.AppliedDigest = &report.AppliedDigest
	}
	if report.Failure != "" {
		body.Failure = &report.Failure
	}
	if report.RestoredAt != nil {
		utc := report.RestoredAt.UTC()
		body.RestoredAt = &utc
	}
	var answer Answer
	if err := c.post(ctx, "agent/check-in", credential, http.StatusOK, body, &answer); err != nil {
		return Answer{}, fmt.Errorf("checking in: %w", err)
	}
	if string(answer.Policy) == "null" {
		answer.Policy = nil
	}
	return answer, nil
}
