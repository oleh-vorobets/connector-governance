# Why I built it this way

You asked for one thing: employees should only be able to pick connectors you have approved. So for every option I asked the same question: does it stop someone from choosing a connector, or does it only react after they already have?

**What I chose.** ChatGPT desktop already has a lock for this. OpenAI built admin rules into the app: a protected file on the computer that says which connectors exist for that person. My tool manages that lock for you. You approve Slack in a dashboard, and a small agent on each computer writes the rule, checks that nobody has changed it, and reports back. ChatGPT itself does the blocking, so if my agent ever stops, the last rules still hold.

**Why not a PreToolUse hook?** It sounds like a natural fit: a script that runs before every tool call and can say no. I decided against it for three reasons:

- **It acts too late.** The hook runs when a connector is about to be used. By then the employee has already found it, connected it, and signed in. You asked for connectors they cannot select at all.
- **It can fail open.** If the script crashes, takes too long, or returns something ChatGPT does not understand, the call can go ahead. With the admin rules, a damaged file blocks instead.
- **OpenAI does not present it as a lock.** Its own documentation calls hooks a useful guardrail, not a complete enforcement boundary, and some kinds of calls never reach the hook.

A hook is still the right tool for a finer question, such as "Slack may read messages but not send them". I would add it later, on top of the lock and not in place of it.

**Why not only Intune or Jamf?** You need them, and I use them to install the agent. They could also deliver the rules file on their own. But they check in on their own schedule, they would not tell you which computers really follow today's policy, and your administrator would be editing configuration files instead of switching a connector on or off.

**Why not block the connectors on the network?** A network filter works from a list of unwanted addresses, and anyone can connect to an address that is not on the list yet. A connector that runs as a program on the employee's own computer may never show up there, and a laptop on home Wi-Fi may not pass through the filter at all.

**Why not OpenAI's own cloud policies?** They would be the simplest answer, but they apply to people who sign in with a ChatGPT account. You use API keys, so they would not reach your employees.

**Why not OpenAI's self-hosted configuration server, without an agent?** This was the close second. It still needs a protected file on every computer, and nothing would repair that file or tell you it is missing. A missing file means no rules at all, so I want something watching it.

**Why not change the app or watch the screen?** It would break with every ChatGPT update, and people would find ways around it.

**How sure am I?** I tested the rules on the same engine ChatGPT desktop runs on. Unapproved connectors disappeared, and every way around them that I tried failed: adding one by hand, giving it an approved name, and signing in with a personal account. I tested on Linux, not yet in the desktop app on Windows and Mac. That is why the first step of the plan is to prove it on two of your real computers before we build anything further.

**What it does not solve.** An approved Slack connector can still be used with a personal Slack account; you limit that in Slack's own settings. And ChatGPT in a web browser is outside this first version. I would rather tell you that now than have you find it later.
