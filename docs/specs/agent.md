# Spec: agent

A Go program in `agent/`, standard library only, one executable per system. It runs as root or SYSTEM, installed and started by the company's device management. Protocol: `agent-protocol.md`.

## Commands

- `connector-agent run`: the service. Runs until it is stopped.
- `connector-agent once`: one full pass (restore, check in, apply), then exits. 0 when the current policy is applied, 1 otherwise.
- `connector-agent status`: prints the applied version, the last successful check-in, and the last repair. Changes nothing.
- `connector-agent hook`: run by ChatGPT before each connector call, as the employee. See "Open chats".
- `--root <folder>` puts every path under that folder, for tests and demonstrations without administrator rights.

## Files

| Purpose                      | macOS and Linux                                                                                         | Windows                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Settings, from the installer | `/etc/connector-agent/settings.json`                                                                    | `%ProgramData%\ConnectorAgent\settings.json` |
| State, owned by the agent    | `/var/lib/connector-agent/state.json` (macOS: `/Library/Application Support/ConnectorAgent/state.json`) | `%ProgramData%\ConnectorAgent\state.json`    |
| Policy folder                | `/etc/codex`                                                                                            | `%ProgramData%\OpenAI\Codex`                 |

Settings: `{ "serverUrl": "https://...", "enrollmentKey": "..." }`. `serverUrl` must use HTTPS, except for localhost addresses. State holds the credential and the last policy with its digest, and is readable only by its owner.

## Behaviour

1. **Blocked from the start.** Before the first contact with the server, when no policy is stored, the agent writes the built-in policy that blocks every connector.
2. **Applies safely.** Each file is written to a temporary file beside the target, flushed, given mode 0644, and renamed over it. Files are written in the order the policy lists them, and files of the old policy that are no longer listed are removed last. Then the agent reads the files back, and only then counts the version as applied.
3. **Keeps the last policy.** When the server cannot be reached, the stored policy stays in force for as long as it takes. Retries wait 5 seconds, doubling to 5 minutes, with random variation.
4. **Repairs.** Every 5 seconds it compares the policy files with the stored policy. It rewrites a file that was changed, deleted, replaced by a link, or given other permissions (not on Windows, where the installer sets them), and records the time as `restoredAt`. Its own updates are not repairs.
5. **Checks in** every `checkInSeconds`, and right after applying a policy, so the dashboard learns of it at once. Values outside 5 to 3600 are brought into that range.
6. **Fails without opening.** An invalid policy leaves the previous one in force and is reported as `failure`. So does a policy whose first file, `requirements.toml`, cannot be written. Once that file is in place it is never rolled back, because from then on a connector can only be missing, never wrongly allowed. If a later file fails, the agent reports `write_failed`, keeps the version unapplied, and tries again every 5 seconds until all files are in place. A damaged state file counts as no stored policy, so the blocking policy applies.
7. **Owns the policy folder's files.** The first time it replaces a file it did not write, it keeps the original beside it as `<name>.before-connector-agent`, and never overwrites that copy. When the policy folder itself is a link, the agent builds the new folder beside it first and swaps it in, so a failure leaves the company's own rules in force.
8. Never logs the enrollment key, the credential, or the policy contents.

## Open chats

A chat keeps the connectors it started with, so the policy names `connector-agent hook` as a managed PreToolUse hook (ADR 0004).

- Input: one JSON object on stdin with a string `tool_name`, for example `mcp__slack__search`. Other fields are ignored.
- It reads `requirements.toml` in the policy folder and finds the one line that starts with `# connector-agent allows:`. The rest of the line is a list of prefixes separated by spaces, possibly empty.
- A tool name that starts with one of the prefixes: exit 0, no output.
- Anything else: exit 2, nothing on stdout, and one line on stderr that ChatGPT shows as the reason: `Your company has not approved this connector.` This includes unreadable input, a missing `tool_name`, a missing or unreadable file, and a file with no such line or with more than one.
- It needs no administrator rights, takes no lock, reads neither settings nor state, writes nothing, contacts nobody, and works while the service runs. Input over 16 MiB is refused.

A stopped or removed agent cannot repair anything. The files it wrote stay in force, and the dashboard shows the computer as silent.

## Known limits

- On Windows, a program that holds `requirements.toml` open without sharing it can keep the agent from replacing it. The computer then shows `write_failed`, and the previous policy stays in force until that program ends. To be measured on a real Windows computer.
- A full disk keeps a new policy from being stored, and so from being applied. The computer shows `write_failed`.
- The policy names the agent's usual folder. On a Windows computer whose Program Files folder is not on `C:`, the hook does not run, so open chats keep a blocked connector until ChatGPT restarts.
- The hook covers calls the model makes, not buttons inside a connector's own widget. If it cannot start or takes over 10 seconds, ChatGPT lets the call through. Codex runs it through the employee's login shell, so it is a safeguard for open chats and not the lock.
- A connector that is approved again works at once in chats that had it before. Chats opened while it was blocked get it after ChatGPT restarts, or when the employee installs any connector.
- Policies are not signed: whoever controls the server controls the policy.
