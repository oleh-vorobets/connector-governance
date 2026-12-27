# Connector Governance for ChatGPT desktop

A system administrator decides which third-party connectors employees can use in ChatGPT desktop. An agent on every computer puts that decision in force, and the dashboard shows where it is confirmed.

```text
Dashboard (web)  →  Policy server (api)  ←  Agent on every computer  →  ChatGPT desktop
 decides             keeps the policy        writes and guards the       shows only approved
                     and its history         admin rules                 connectors
```

Everything is blocked unless an administrator approves it. The agent does not block anything itself: it writes the admin rules that OpenAI builds into ChatGPT desktop, and repairs them if somebody changes them.

| Path           | What it is                                                                          |
| -------------- | ----------------------------------------------------------------------------------- |
| `docs/plan`    | The two-page implementation plan                                                    |
| `docs/specs`   | What each part does, including the protocol between the server and the agent        |
| `docs/adr`     | Decisions that would be hard to reverse                                             |
| `api`          | Policy server: NestJS and PostgreSQL                                                |
| `web`          | Dashboard: Next.js, in English and Ukrainian                                        |
| `agent`        | Endpoint agent: Go. `agent/packaging` has the service files and install steps       |
| `policy-check` | Proves on a real Codex runtime that a policy allows what it should and nothing else |

## Run it on your computer

You need Docker, Node 22.13 or newer, and pnpm.

1. Run `pnpm install` in `api` and in `web`, and copy `.env.example` to `.env` in both.
2. In `api/.env`, set `JWT_SECRET` and `ENROLLMENT_KEY`, each to its own output of `openssl rand -base64 48`.
3. In `api`:

   ```bash
   pnpm db:up && pnpm db:deploy && pnpm build
   ```

   ```bash
   pnpm admin:create you@example.com
   ```

   ```bash
   pnpm dev
   ```

4. In `web`, run `pnpm dev` and open http://localhost:3001.

To use a ready-made demo account instead of your own, see [DEMO.md](DEMO.md).

## Install the agent

Build it with `make build` in `agent`; the programs land in `agent/dist`. Then follow the steps for [Windows](agent/packaging/windows/INSTALL.md), [macOS](agent/packaging/macos/INSTALL.md), or [Linux](agent/packaging/linux/INSTALL.md). For a whole company, a device management tool such as Intune or Jamf runs the same steps on every computer.

The agent takes over two of OpenAI's system files, `requirements.toml` and `config.toml`, and keeps a copy of what was there. Employees must not be administrators on their computers: an administrator can remove any agent.

## Before a real deployment

- **HTTPS.** The agent refuses a plain HTTP server, except on its own computer.
- **A proxy in front of the dashboard that overwrites `X-Forwarded-For`.** The server limits sign-in attempts by that address. If the dashboard can be reached directly, a caller can invent addresses and get around the limit.
- **`TRUSTED_PROXIES`.** If the dashboard and the API run on different machines or containers, set it to the dashboard server's address. Otherwise all administrators share one rate limit.
- **Keep the API private** except for `/agent/*`. Only the dashboard's server needs the rest.
- **Company sign-in.** This version has an email and a password. The plan replaces them with single sign-on.
- **Signed programs.** `agent/dist` is unsigned; Windows and macOS warn about or block unsigned programs.
- **Test each new ChatGPT version** with both checks in `policy-check` before you allow the update.
- **Update agents before the server.** An older agent does not know the check that new policies ask for, and ChatGPT then refuses every connector.

## Known limits

- In a chat that is already open, a blocked connector stays visible, but ChatGPT refuses to use it. Chats opened before the agent was installed or updated to this version need one restart.
- A connector that is approved again reaches chats opened while it was blocked only after ChatGPT restarts.
- An approved service is not an approved account: a personal Slack account still works, unless Slack itself forbids it.
- 20 of OpenAI's 54 plugins can be approved. The others have no remote connection, start a program on the computer, live in other repositories, or, for GitHub, contain a client secret.
- Computers cloned with the same machine id count as one computer.
- Whoever holds the enrollment key and a computer's machine id can enroll in its place and report falsely.
- Tested on Linux with Codex 0.171.0 and 0.180.0, the runtime ChatGPT desktop shares. Not yet tested: the app's own screens, and the agent as a service on Windows and macOS.
