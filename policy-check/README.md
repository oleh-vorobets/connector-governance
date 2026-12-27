# Policy check

Runs a folder of generated policy files against the real Codex runtime, which ChatGPT desktop shares, in a disposable Docker container. Run it when the generated files change and before the company allows a new ChatGPT desktop version.

```bash
bash policy-check/check.sh policy-check/examples/approved 0.180.0 slack,figma,canva
bash policy-check/check.sh policy-check/examples/blocked 0.180.0 ""
```

The arguments are a folder that mirrors `/etc/codex`, the Codex version, and the connectors that should be available. Always give the last one, or the check trusts the folder's own list. It prints PASS and FAIL lines and exits 1 when anything failed. No account is needed: it signs in with a fake key, which OpenAI refuses, and contacts connector services without credentials.

A second check shows what a policy change does to a chat that stays open. It uses made-up connectors and the agent from `agent/dist`, so run `make build` in `agent` first:

```bash
bash policy-check/check-open-chats.sh 0.180.0
```

Neither check covers the desktop app's screens, Windows, or macOS. The findings behind it are in `docs/research/codex-admin-rules.md`.
