package main

import (
	"cmp"
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"runtime"

	"connector-agent/internal/enforcer"
	"connector-agent/internal/folder"
	"connector-agent/internal/server"
	"connector-agent/internal/settings"
	"connector-agent/internal/system"
)

const (
	exitDone   = 0
	exitFailed = 1
	exitUsage  = 2

	usage = `Usage: connector-agent <command> [--root <folder>]

Commands:
  run      keep the policy in force until stopped
  once     make one full pass: restore, check in, apply
  status   show the applied version, the last check-in, and the last repair
  hook     answer ChatGPT whether a connector call on stdin is allowed

  --root <folder>   put every path under this folder
`
)

var machineID = system.MachineID

func execute(ctx context.Context, args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	command, root, err := parse(args)
	if err != nil {
		fmt.Fprintf(stderr, "%v\n\n%s", err, usage)
		return exitUsage
	}
	paths := system.PathsFor(runtime.GOOS, cmp.Or(os.Getenv("ProgramData"), `C:\ProgramData`), root)
	if command == "status" {
		return status(paths.State, stdout, stderr)
	}
	if command == "hook" {
		return hook(filepath.Join(paths.PolicyBase, paths.PolicyName, "requirements.toml"), stdin, stderr)
	}

	log := slog.New(slog.NewTextHandler(stderr, nil))
	release, err := system.Lock(filepath.Join(filepath.Dir(paths.State), "connector-agent.lock"))
	if errors.Is(err, system.ErrLocked) {
		fmt.Fprintln(stderr, err)
		return exitFailed
	}
	if err != nil {
		// Without a lock two agents could disturb each other, but without an agent nothing is blocked.
		log.Error("continuing without a lock", "error", err)
	} else {
		defer release()
	}

	agent := enforcer.New(enforcer.Config{
		Folder:    folder.New(paths.PolicyBase, paths.PolicyName),
		StateFile: paths.State,
		Connect:   func() (*server.Client, error) { return connect(paths.Settings, root) },
		Log:       log,
	})
	work := agent.Run
	if command == "once" {
		work = agent.Once
	}
	if err := work(ctx); err != nil {
		log.Error(command+" failed", "error", err)
		return exitFailed
	}
	return exitDone
}

func parse(args []string) (command, root string, err error) {
	flags := flag.NewFlagSet("connector-agent", flag.ContinueOnError)
	flags.SetOutput(io.Discard)
	flags.StringVar(&root, "root", "", "")
	if err := flags.Parse(args); err != nil {
		return "", "", err
	}
	command = flags.Arg(0)
	if flags.NArg() > 1 {
		if err := flags.Parse(flags.Args()[1:]); err != nil {
			return "", "", err
		}
		if flags.NArg() > 0 {
			return "", "", fmt.Errorf("unexpected argument %q", flags.Arg(0))
		}
	}
	switch command {
	case "run", "once", "status", "hook":
	case "":
		return "", "", errors.New("no command given")
	default:
		return "", "", fmt.Errorf("unknown command %q", command)
	}
	flags.Visit(func(f *flag.Flag) {
		// An unset shell variable must not turn a demonstration into changes to the real system.
		if root == "" {
			err = errors.New("--root needs a folder")
		}
	})
	if err != nil || root == "" {
		return command, root, err
	}
	root, err = filepath.Abs(root)
	return command, root, err
}

func connect(settingsFile, root string) (*server.Client, error) {
	loaded, err := settings.Load(settingsFile)
	if err != nil {
		return nil, err
	}
	id, err := machineID(root)
	if err != nil {
		return nil, fmt.Errorf("identifying this computer: %w", err)
	}
	// The name is only for display, and TrimName has an answer for an empty one.
	hostname, _ := os.Hostname()
	return server.New(loaded.ServerURL, loaded.EnrollmentKey, server.Identity{
		MachineID:    id,
		Name:         system.TrimName(hostname),
		Platform:     system.Platform(runtime.GOOS),
		AgentVersion: version,
	}), nil
}
