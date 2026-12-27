# Enforce through OpenAI's own admin rules

The agent writes the admin-only files that ChatGPT desktop already obeys, instead of blocking network traffic, checking each call in a PreToolUse hook, or changing the app. Network blocking cannot tell an approved connector from an employee's own copy of it and breaks when addresses change. A hook acts only after the connector is chosen and connected, and lets the call run when it fails. Changing the app breaks with every update. OpenAI's rules act inside the app and survive a stopped agent.

## Consequences

We depend on OpenAI's format, so the server alone knows it, and a lab check runs the generated files against the real Codex runtime. The agent owns both system files completely: other settings there would have to be moved, because a mixed file could weaken the block.
