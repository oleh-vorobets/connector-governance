package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
)

const (
	// exitRefuse makes ChatGPT refuse the call and show stderr as the reason.
	exitRefuse = 2

	maxHookInput = 16 << 20
	allowsLine   = "# connector-agent allows:"
)

// hook decides one connector call by the policy as it is on disk now, not as it was when the chat started.
func hook(requirementsFile string, stdin io.Reader, stderr io.Writer) int {
	tool, err := toolName(stdin)
	if err == nil && allows(requirementsFile, tool) {
		return exitDone
	}
	fmt.Fprintln(stderr, "Your company has not approved this connector.")
	return exitRefuse
}

func toolName(stdin io.Reader) (string, error) {
	raw, err := io.ReadAll(io.LimitReader(stdin, maxHookInput+1))
	if err != nil {
		return "", err
	}
	if len(raw) > maxHookInput {
		return "", errors.New("the input is too large")
	}
	// A map, because a struct would also accept other spellings such as Tool_Name.
	var call map[string]json.RawMessage
	if err := json.Unmarshal(raw, &call); err != nil {
		return "", err
	}
	var name string
	err = json.Unmarshal(call["tool_name"], &name)
	return name, err
}

func allows(requirementsFile, tool string) bool {
	contents, err := os.ReadFile(requirementsFile)
	if err != nil {
		return false
	}
	var lists []string
	for line := range strings.Lines(string(contents)) {
		if list, found := strings.CutPrefix(line, allowsLine); found {
			lists = append(lists, list)
		}
	}
	if len(lists) != 1 {
		return false
	}
	for _, prefix := range strings.Fields(lists[0]) {
		if strings.HasPrefix(tool, prefix) {
			return true
		}
	}
	return false
}
