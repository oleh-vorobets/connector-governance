# Spec: agent protocol

The contract between the API and the agent on each computer. Both sides are built from this file. JSON over HTTPS; the agent always starts the conversation.

## Enrollment

`POST /agent/enroll`, body `{ enrollmentKey, machineId, name, platform, agentVersion }`

- `enrollmentKey`: one secret for the whole company, delivered with the agent's installer. The API reads it from `ENROLLMENT_KEY` and refuses to start when it is missing or shorter than 32 characters.
- `machineId`: 64 lowercase hex characters, a SHA-256 the agent derives from the operating system's machine id.
- `platform`: `windows`, `macos`, or `linux`. `name`: 1 to 255 characters. `agentVersion`: 1 to 32 characters.
- 201 `{ computerId, credential }`. The credential is 32 random bytes, base64url, shown once; the API stores only its SHA-256 hash.
- 401 for a wrong key, compared in constant time.
- Enrolling a known `machineId` keeps the same computer, updates its details, and replaces its credential. What the computer applied is forgotten until it reports again, so a new credential never inherits a confirmation.

## Check-in

`POST /agent/check-in`, `Authorization: Bearer <credential>`

```json
{
  "agentVersion": "0.1.0",
  "name": "TRN-LT-0142",
  "appliedVersion": 13,
  "appliedDigest": "5f1c...",
  "failure": null,
  "restoredAt": null
}
```

- `appliedVersion`: the policy version whose files are on disk and verified, or `null` when no policy was ever received.
- `appliedDigest`: the `digest` that came with that policy, or `null` together with `appliedVersion`. The agent stores and repeats it without interpreting it.
- `failure`: `null`, or one of `write_failed`, `invalid_policy`: why the newest policy the agent received is not applied.
- `restoredAt`: ISO time of the latest repair after something changed the files, or `null`. The agent keeps sending the same value; the API records it once.

200 answer:

```json
{
  "policy": {
    "version": 14,
    "digest": "9ab0...",
    "files": [{ "path": "requirements.toml", "contents": "..." }]
  },
  "checkInSeconds": 60
}
```

- `digest` is the SHA-256, in lowercase hex, of the exact files for this platform. Two policies with the same version number but other files, for example after a database restore, are never confused.
- `policy` is `null` when `appliedDigest` is already the digest of the current files.
- 401 when the credential is unknown. The agent then enrolls again.
- Version 0 is the policy before anything was published: nothing is approved. It is served like any other version.

## Policy files

Files are generated for the computer's platform, because OpenAI's rules contain absolute paths. The agent treats contents as opaque text. The API alone knows OpenAI's format, so a format change needs no agent update.

- `path` is relative to the agent's policy folder, uses `/`, and has no empty, `.` or `..` part. The agent refuses a policy that breaks this, or that has no `requirements.toml`, with `invalid_policy`.
- A policy lists every file it needs. The agent removes files that an earlier policy wrote and the new one no longer lists, and touches nothing else.
- The API lists `requirements.toml` first, and the agent keeps the order it is given. Once the new rules are in place, no mix of old and new files opens access. In the other order, a connector that was just blocked would stay available for a moment.
- `requirements.toml` always holds exactly one line `# connector-agent allows: <prefixes>`: for each server of each approved connector, in the order of the policy, `mcp__<server>__`, where every character of the server name other than a letter, digit or `_` becomes `_`, as Codex does in tool names. With nothing approved the line ends after the colon. The hook reads this line, so the agent still needs no knowledge of OpenAI's rules.
- `requirements.toml` declares the hook on every platform, also when nothing is approved: `[features] hooks = true`, the agent's folder as `managed_dir` (`windows_managed_dir` on Windows), and a `PreToolUse` command hook with matcher `^mcp__`, a timeout of 10 seconds, and the command `"<agent>" hook`, with the path in double quotes. Paths: `/Library/Application Support/ConnectorAgent/connector-agent`, `/usr/local/sbin/connector-agent`, and `C:\Program Files\ConnectorAgent\connector-agent.exe`. The agent must be updated before the server, because an older agent answers `hook` with exit code 2, which refuses every call.
- `version` in a connector's `plugin.json` rises whenever its servers change. Otherwise installed copies keep the old address and are blocked by the new rule.
- When the catalog or the file format changes, the digest changes too, so computers receive the new files under the same policy version.
