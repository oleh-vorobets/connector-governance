# Connector Governance

The tool an IT administrator uses to decide which third-party connectors employees can use in ChatGPT desktop, and to see that every computer follows the decision.

## Language

**Administrator**:
The person who decides which **Connectors** are approved. The only kind of person who signs in.
_Avoid_: User, admin user, operator

**Employee**:
A person who uses ChatGPT desktop on a company **Computer**. Never signs in to this tool.
_Avoid_: User, end user

**Connector**:
A link from ChatGPT desktop to an outside service, such as Slack or Figma. OpenAI delivers it as a "plugin".
_Avoid_: Plugin, app, integration

**Catalog**:
The list of **Connectors** the **Administrator** can choose from.
_Avoid_: Marketplace, store

**Custom connector**:
A **Connector** an **Employee** sets up by hand instead of choosing it from the **Catalog**. Always blocked.
_Avoid_: MCP server, manual connector

**Approved**:
Said of a **Connector** that **Employees** can select. Every other **Connector** is **Blocked**.
_Avoid_: Allowed, enabled, whitelisted

**Policy**:
The full set of **Approved** **Connectors** for the whole company at one moment.
_Avoid_: Rules, configuration, settings

**Policy version**:
The number a **Policy** gets each time the **Administrator** publishes a change.
_Avoid_: Revision

**Computer**:
A company machine with ChatGPT desktop and the **Agent** on it.
_Avoid_: Device, endpoint, host

**Agent**:
The program on each **Computer** that puts the **Policy** in force and restores it when something changes it.
_Avoid_: Client, daemon, service

**Enrollment**:
A **Computer** introducing itself to this tool for the first time.
_Avoid_: Registration, onboarding

**Check-in**:
An **Agent** asking for the current **Policy** and reporting the state of its **Computer**.
_Avoid_: Heartbeat, sync, poll
