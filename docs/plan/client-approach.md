# Keeping ChatGPT connectors under control at Trinity

Today, anyone at Trinity can open the ChatGPT desktop app, connect it to an outside service and start passing it data. Nobody approves that connection, and you have no way of seeing that it happened. You've asked me to put a stop to it while keeping the few connectors people really need, such as Slack, Figma and Canva.

This is how I'd do it, and how I ended up choosing this route over the others I looked at.

## What you'd get

Your administrator gets a web page listing the connectors, with a switch beside each one. Everything starts out blocked. To allow Slack, they turn it on, look over the change and publish it for the whole company.

On every employee's computer there's a small background program, which I'll call the agent. Once a minute it asks our server if anything has changed. When something has, it updates the rules on that computer, reads them back to check they were saved properly, and reports in. The web page then shows which computers have confirmed the new rules and which haven't. If one goes quiet for 24 hours, it gets flagged. There's also a history of who changed what.

Most employees will hardly notice. They'll open the list of connectors in ChatGPT and find only the ones you've approved, and if somebody tries to add another by hand, it stays switched off. People who already use an approved connector will have to install it once more from the company list, so it's worth telling them beforehand.

## Who does the blocking

ChatGPT does it itself. OpenAI built administrator rules into the desktop app, and the app reads them from a protected file on the computer. Whatever employees change in their own settings, those rules win. What's missing is a simple way to manage that file across all your computers and to know it's still there, and that's the part I'd build.

Because the app does the blocking, a problem on our side doesn't open everything up. If our server is down or a laptop is offline, the last rules stay in force. Should someone delete the file, the agent puts it back within seconds and reports it. A newly set up computer blocks every connector until your rules arrive.

## The other options I considered

I looked hard at a PreToolUse hook, which is a small script that runs just before ChatGPT uses a tool and can refuse the request. My trouble with it is timing. By then the employee has already found the connector, added it and signed in, and you wanted unapproved connectors to be impossible to pick. If the script crashes or takes too long, the request can also go through anyway. OpenAI's own documentation calls hooks a guardrail and says they aren't a complete barrier. I'd still add one later for finer rules, like letting Slack read messages but not send them.

Intune and Jamf, the systems companies use to manage their computers, are part of my plan, since one of them has to install the agent. They could deliver the rules file as well. Your administrator would then be editing configuration files, though, with no clear view of which computers are following today's rules.

Blocking connectors on the network means keeping a list of bad addresses, and a new connector works until somebody adds it to that list. A laptop on home Wi-Fi may never pass through the filter at all.

OpenAI's cloud policies would have been the easiest answer. Unfortunately they only cover people who sign in with a ChatGPT account, and your employees use API keys, which are access codes used in place of that sign-in.

The closest alternative was OpenAI's configuration server, which hands out the rules without any agent. It still relies on a protected file on each computer, and nothing would notice if that file disappeared. I tested what happens then: with the file gone, there are no rules at all. That's the main reason I want an agent watching it.

## What I've tested so far

I ran the rules against Codex, the engine inside the ChatGPT desktop app, and unapproved connectors vanished from the list. Then I tried to get past them. I added a connector by hand, gave one the name of an approved connector, and tried signing in with a personal ChatGPT account. Each attempt failed.

There's also an early working version of the web page, server and agent. When I approved Slack and blocked Figma, a test computer picked up the change in 24 seconds.

All of that was on Linux. I haven't tested the desktop app itself on Windows or Mac yet, so I'd start there, with one computer of each. After that I'd add company sign-in and properly signed installers, then run a two-week pilot with your IT team before rolling it out to everyone in stages.

## What it won't do

Approving Slack doesn't control which Slack account someone uses. An employee could still connect a personal one, and you'd need to restrict that in Slack's own settings.

If a chat is already open when you block a connector, it can keep using that connector until ChatGPT is restarted. The administrator gets a warning, but I decided against forcing a restart because people could lose work.

This first version doesn't cover ChatGPT on the web. It also leaves out the browser built into the desktop app and the commands the app can run on a computer. OpenAI's rules can limit those last two, so they'd be next on my list.

## What I need you to confirm

Before I start, please check these with your IT team:

1. Employees don't have administrator rights on their computers. Anyone who does could remove the agent.
2. Your Windows and Mac computers are managed through Intune, Jamf or something similar.
3. Nothing else at Trinity uses OpenAI's two system settings files, because the agent needs to be the only thing writing to them.
