# Stop blocked connectors in open chats with a hook

OpenAI's rules decide what a chat can reach when the chat starts. A chat that was already open kept a connector after it was blocked, until ChatGPT restarted. The policy now also carries a managed PreToolUse hook that runs `connector-agent hook` before each connector call. It reads the policy file as it is at that moment and refuses connectors that are no longer in it, so nobody loses work to a forced restart.

We considered restarting ChatGPT from the agent, which interrupts people, and OpenAI's reload request, which only the app itself can send. The hook adds to the rules of ADR 0001 and replaces none of them: a new chat is still decided by the rules alone.

## Consequences

If the hook cannot run, the call goes through, as it did before. Codex starts it through the employee's own login shell, so an employee who prepares that shell in advance can defeat it, but only in chats that are already open. Chats opened before the first policy with the hook need one restart.
