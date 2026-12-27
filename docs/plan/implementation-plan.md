# Connector Governance for ChatGPT desktop: v1 plan

Trinity's employees can connect ChatGPT desktop to any outside service, and at the moment nobody decides which of those services are acceptable. To fix that, I would build a dashboard where an administrator approves connectors for the whole company, and a small agent that runs on every computer and puts those decisions in force. Until someone approves a connector, it will be blocked.

The agent would leave the actual blocking to ChatGPT. OpenAI already builds administrator rules into the desktop app, and the app obeys them, so the job of my tool is to manage those rules and keep them in place.

## How it will work

![How it works](how-it-works.svg)

The administrator switches on Slack, Figma and Canva, for example, then reviews the change and publishes it. Each publication becomes a new numbered version of the company policy. Once a minute, every agent asks the server whether there is a newer version, and if there is, it writes the rules into a protected system file that ChatGPT reads and employees cannot edit. The agent then reads the file back and reports the version it found. Because the dashboard will show which computers have confirmed and which have not, the administrator never has to assume that a change has arrived.

An employee who opens the connector list will see only what is approved. They might still try to add a connector by hand or sign in with a personal ChatGPT account, and the same rules deal with both. A connector added by hand will stay off because its name and address must match the policy, and a personal sign-in will be refused because only API keys will be allowed.

I also want to be sure that a failure never opens access. A new computer will block everything until its first policy arrives, and one that goes offline will keep the last policy it had. If someone changes or deletes the file, the agent will restore it within seconds and report it. Any computer that stays silent for 24 hours will be flagged.

## How I decided

I was looking for the point of control that is hardest to get around and least likely to break when the app updates. I compared seven options:

| Option                                              | Why I would or would not use it                                                                                                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **OpenAI's admin rules, managed by an agent**       | **My choice.** The rules work inside the app, OpenAI documents them, and they stay in force even if the agent stops                                          |
| OpenAI's configuration server, without an agent     | A close second. It still needs a protected file on each computer, and nothing would notice if that file went missing                                         |
| OpenAI's cloud policies                             | These reach only people who sign in with a ChatGPT account, and Trinity uses API keys                                                                        |
| PreToolUse hook, a script run before each tool call | It runs too late, when the connector is already chosen and connected, and if the script fails the call can go through. Could be useful later for finer rules |
| Intune or Jamf alone                                | We need one of them to install the agent, but neither gives us a connector list to manage or shows which computers comply                                    |
| Blocking addresses on the network                   | Misses laptops at home, and every new connector works until someone lists it                                                                                 |
| Modifying the app itself                            | Would break with updates and is easy to get around                                                                                                           |

A few details of OpenAI's rules shaped the design. Restricting only the catalog would be too little, since an employee can edit a connector's files and point it elsewhere, so the policy will also fix each connector's address. A missing file also means no rules at all. That is my main reason for wanting an agent that keeps watching the file, since a tool that only delivers it once would not notice it was gone.

I would also keep an approval narrow. OpenAI's packages can include instructions and code that change later, so ours will contain only the connection. The price is that Figma and Canva lose their ready-made skills.

## What I will build, and in what order

The dashboard, built in Next.js, will have three pages, covering connectors, computers, and the history of who changed what. Behind it, a policy server (NestJS and PostgreSQL) will store the versions. I want the server to be the only part that knows OpenAI's file format, so that a format change does not mean updating every computer. The agent will be one small Go program for Windows and Mac, installed through Intune or Jamf and run as a system service.

| Step                          | Done when                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| 1. Prove it on real computers | The rules hold in the ChatGPT desktop app itself, on one Windows and one Mac computer      |
| 2. Build the core             | Approving a connector makes it appear on a test computer, and blocking it makes it go away |
| 3. Make it safe to run        | Company sign-in, signed installers, alerts and backups are in place                        |
| 4. Pilot with the IT team     | Two weeks pass without a wrongly blocked connector or an unexplained silent computer       |
| 5. Roll out in stages         | At least 98% of active computers confirm a new policy within a day                         |
