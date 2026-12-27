# Which admin rules control connectors in Codex (API key mode)

Tested on `@openai/codex` 0.171.0 and 0.180.0 (newest on npm, 2026-12-27), Linux arm64 container, fake API key, user `alice`, rules owned by root.
This tests the CLI runtime (`codex` and `codex app-server`), not the desktop app's screens, macOS, or Windows.
Everything below is observed unless marked **Inferred**. Slack, Figma and Canva were never signed in to: "enabled" means the runtime contacted the server and got "auth required".
No difference was found between the two versions in the checks run on both. `q2_preinstall.py` and `q10_extras.py` ran on 0.171.0 only.
The files our tool should generate are in `policy-check/examples/` and described in the last section.

## First rule set (marketplace `trinity`)

The files that pass are in `policy-check/examples`.

Three layers are needed; none is enough alone:

| Layer                                          | What it does                                                           | What it misses alone                                                                   |
| ---------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `[marketplaces]` allowlist                     | Hides and blocks install of everything outside the company marketplace | User-added MCP servers; plugins whose files the user edits in `~/.codex/plugins/cache` |
| `[plugins."x@trinity".mcp_servers.x] identity` | Disables every plugin server whose name and URL are not listed         | User-added MCP servers; plugins stay visible and installable                           |
| `[mcp_servers.<placeholder>] identity`         | Disables every user-added MCP server                                   | Plugin servers                                                                         |

**Trap: do not use an empty `[mcp_servers]` table next to plugin rules.** It disables approved plugin servers too. Use one placeholder entry.

## Q1. No rules, API key mode

- `requirements.toml`: none.
- `plugin/list` returns one marketplace, `openai-api-curated`, with 54 plugins, all `AVAILABLE`. It is cloned in the background, so the list is empty for about the first 12 s.
- `plugin/install` for slack succeeds. `codex mcp list` then shows `slack https://mcp.slack.com/mcp enabled, Not logged in`.

## Q2. Company marketplace only

```toml
# /etc/codex/requirements.toml
[marketplaces]
restrict_to_allowed_sources = true
[marketplaces.allowed_sources.trinity]
source = "local"
path = "/opt/trinity/marketplace"
```

```toml
# /etc/codex/config.toml
[marketplaces.trinity]
source_type = "local"
source = "/opt/trinity/marketplace"
[plugins."slack@trinity"]
enabled = true
```

- Unapproved plugins disappear: `plugin/list` returns only `trinity` with 3 plugins. On a fresh profile the official catalog is not even cloned.
- Install errors: `` plugin `notion` was not found in marketplace `trinity` `` and, when the official clone is already on disk, ``marketplace source `https://github.com/openai/plugins.git` is not allowed by requirements from /etc/codex/requirements.toml``.
- `codex plugin marketplace add`, Git or local, fails with the same "is not allowed by requirements" error. A marketplace inside a repository is not listed and cannot be installed from.
- System `config.toml` registers the marketplace for every user with no user action.
- `[plugins."x@trinity"] enabled = true` there also preinstalls the plugin, but only after a client calls `plugin/list` on an app-server. Starting the app-server, `thread/start`, `plugin/installed`, `skills/list`, `plugin/read` and the CLI do not trigger it. `codex plugin add slack@trinity`, run as the user, installs it directly.
- These are defaults, not enforcement: a user's `enabled = false` wins. An uninstalled default plugin returns after the next start.
- A new plugin version in the marketplace folder is picked up at the next start.
- If the user re-points `trinity` at their own folder, the list becomes empty (they only lose access).
- **Inferred:** the desktop app calls `plugin/list` when its plugin screen opens.

## Q3. Unapproved plugin installed before the rules

- Rules: the Q2 files. Before them, slack, notion and build-ios-apps were installed from the official catalog.
- Afterwards none of the three is listed and no MCP server is left; `codex mcp get notion` says no such server.
- The entries stay in the user's `~/.codex/config.toml` and come back if the rules are removed.
- This also drops an approved plugin installed from the official catalog, so the employee needs `slack@trinity`.

## Q4. Official catalog plus identity rules

```toml
[plugins."slack@openai-api-curated".mcp_servers.slack]
identity = { url = "https://mcp.slack.com/mcp" }
```

- Key: `plugins."<plugin>@<marketplace>".mcp_servers.<server name in the plugin's .mcp.json>.identity`, with `{ url = ... }` or `{ command = ... }`.
- One such rule disables every plugin server that has no rule, shown as `disabled: requirements (/etc/codex/requirements.toml)`.
- Unapproved plugins stay visible and install without error. Only their MCP server is disabled.
- `features.plugins = false` removes all plugins. `features.remote_plugin = false` and `features.apps = false` had no effect on this catalog in API key mode.

## Q5. User-added MCP servers

| Rule in `requirements.toml`        | User HTTP and stdio servers    | Plugin servers                             |
| ---------------------------------- | ------------------------------ | ------------------------------------------ |
| none                               | enabled                        | enabled                                    |
| `[mcp_servers]` (empty)            | disabled                       | disabled, even with a matching plugin rule |
| `[mcp_servers.x] identity = {...}` | only an exact name + URL match | not affected                               |
| plugin rule only                   | enabled                        | only an exact match                        |
| placeholder + plugin rule          | disabled                       | only an exact match                        |

Disabled servers were also unreachable by direct tool call (`unknown MCP server`). Under the full rules all of these stayed blocked: an approved name with another URL, with a stdio command, or with a changed path, query or fragment; trusted project `.codex/config.toml`; `-c`; `--profile`; another `CODEX_HOME`; `codex mcp add`; `config/value/write`; a `thread/start` config override.

- With the marketplace rule alone, two bypasses worked: editing `.mcp.json` in `~/.codex/plugins/cache`, and placing a hand-made plugin there. The identity rules stopped both.
- A user server named `slack` disables the approved one for that user (self-inflicted).
- The string form of `identity.command` ignores arguments (OpenAI docs, not tested).

## Q6. `allowed_login_methods = ["api"]`

- Browser, device-code and access-token login are refused: `ChatGPT login is disabled. Use API key login instead.`
- An existing ChatGPT login (tested with a forged `auth.json`) is ignored: `codex login status` says `Not logged in`. The file is not deleted. API key login then works.
- A user's `forced_login_method = "chatgpt"` makes Codex fail with `authentication requirements do not permit any usable login method`.

## Q7. Broken requirements file

| Case                                                                                                           | CLI (`codex mcp list`) | app-server                                                                                               |
| -------------------------------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------- |
| Invalid or truncated TOML; file unreadable; path is a directory                                                | exits 1                | starts with a warning "Invalid configuration; using defaults", but `thread/start` and `plugin/list` fail |
| Known table with a wrong type, missing `identity`, or unknown key in `[marketplaces]`; `/etc/codex` unreadable | exits 1                | exits 1                                                                                                  |
| Unknown top-level key or feature                                                                               | works, rules enforced  | works, rules enforced, `configWarning`                                                                   |
| **File missing, empty, or a dangling symlink**                                                                 | **no rules**           | **no rules**                                                                                             |
| Relative marketplace path                                                                                      | accepted silently      | accepted silently, no marketplace listed                                                                 |

Broken files fail closed; a missing or empty file fails open. A misspelled top-level key only warns, so that rule is silently off.
`codex app-server --print-startup-config` exits 1 on invalid TOML but 0 on an unknown key. Neither it nor `configRequirements/read` shows marketplace, plugin or MCP rules, so verify with `plugin/list` and `codex mcp list --json`.

## Q8. Changing rules while the app-server runs

| What                                          | New rules apply                                                                                 |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `plugin/list`, `plugin/install`, new sessions | at once, no restart                                                                             |
| A session already open                        | **not until restart**: the removed server still answered after two more completed user messages |
| Same session after an app-server restart      | yes, the removed server is gone                                                                 |
| Open session after `config/mcpServer/reload`  | yes, but only a client of that app-server can send it                                           |

- Both directions work: tightening and loosening.
- **Inferred:** the agent cannot send that reload to the desktop app's own app-server, so cutting off open sessions means restarting the app.
- Of the ordinary requests, only `plugin/install` also refreshes open sessions. A new message, a new session, `plugin/list`, `plugin/installed`, `plugin/reconcile`, `skills/list`, `mcpServerStatus/list`, `config/read`, `config/value/write` and `thread/resume` do not.
- A managed PreToolUse hook that reads the current file refuses a removed connector in an open session, on 0.171.0 and 0.180.0. An employee's `hooks = false` and their own allowing hook do not override it. A missing hook program lets the call through. From Codex's source: it runs through the employee's `$SHELL -lc`, or `cmd /C` on Windows.
- If the file breaks while running, `thread/start` and `plugin/list` fail; replacing it with a valid file recovers without a restart.

## Files our tool generates

`policy-check/examples/approved/` (Slack, Figma, Canva) and `policy-check/examples/blocked/` (nothing) mirror `/etc/codex`. Both pass `policy-check/check.sh` on 0.171.0 and 0.180.0.

**a. Approved.** All three are listed, install, and their servers become enabled. The bypasses in Q5 stay blocked. `.app.json`, skills, hooks and images are not needed for this. Connectors then have no icon data and no skills.

**b. Nothing approved.** Use all three together: marketplace allowlist with an empty listing, empty `[mcp_servers]`, and `features.plugins = false`.

| Version                               | Result                                                                                         |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `features.plugins = false` alone      | not enough: hand-added MCP servers stay enabled, and the install request still returns success |
| Empty listing + empty `[mcp_servers]` | every server off; skills of a hand-made plugin in the cache still load                         |
| Both                                  | every server off, no plugin skills left                                                        |

An approved policy replaces it in the same app-server; new sessions and installs work without a restart. The empty `[mcp_servers]` must become the placeholder at that moment.

**c. Canva removed, then approved again.** It leaves the list and its server is disabled for new sessions. After re-approval it works again without a reinstall. The identity rule does this: dropping Canva only from the listing leaves its server enabled.

**d. Official Slack first.** `slack@approved` installs without a conflict. The old `slack@openai-api-curated` entry stays in the user's config and has no effect.

**e. Partial updates.** All 16 combinations of old and new files were tried for six policy changes.

- Once the new `requirements.toml` is in place, no combination enables or lists anything outside the new policy. Without it, a removed connector stays enabled, and on a first install everything stays open.
- Safe order: `requirements.toml`, `config.toml`, plugin folders, `marketplace.json`, then delete old plugin folders. In between, connectors can only be missing.
- Write each file to a temporary name in the same folder, then rename. `requirements.toml` cut after any of its first 10 lines is either valid TOML or empty, and lets hand-added servers through. A cut just after the placeholder drops the plugin rules, also silently.
- A half-written `config.toml` stops Codex. A broken `marketplace.json` empties the list. A broken `.mcp.json` installs a connector with no server and no error.
- Raise `version` in `plugin.json` whenever `.mcp.json` changes. With the same version, installed copies keep the old URL and are then blocked by the new rule until reinstalled. With a new version they update when a client next calls `plugin/list`.

**Left open under the approved policy**

- A hand-made plugin placed in the user's own cache still loads its skills (text instructions). Its server is disabled. Plugin hooks were not tested; `allow_managed_hooks_only = true` is the documented control.
- **Inferred:** these rules do not stop an employee from reaching a service through shell commands, or from running another MCP client.
