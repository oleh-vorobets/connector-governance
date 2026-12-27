package main

import (
	"fmt"
	"io"
	"time"

	"connector-agent/internal/state"
)

func status(stateFile string, stdout, stderr io.Writer) int {
	stored, err := state.Load(stateFile)
	if err != nil {
		fmt.Fprintln(stderr, err)
		return exitFailed
	}
	applied := "none (every connector is blocked)"
	if stored.Policy != nil {
		applied = fmt.Sprint(stored.Policy.Version)
	}
	fmt.Fprintf(stdout, "Applied version: %s\n", applied)
	fmt.Fprintf(stdout, "Last check-in: %s\n", moment(stored.LastCheckIn))
	fmt.Fprintf(stdout, "Last repair: %s\n", moment(stored.RestoredAt))
	return exitDone
}

func moment(t *time.Time) string {
	if t == nil {
		return "never"
	}
	return t.UTC().Format(time.RFC3339)
}
