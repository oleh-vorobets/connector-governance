# Install on Windows

`install.ps1` installs and upgrades the agent. **It has not been run on Windows yet**: do the [checks below](#checks-on-the-first-real-computer) on one computer before sending it to others.

The agent runs as a scheduled task under SYSTEM, because a Windows service would need code outside Go's standard library. The task starts at boot, and again within a minute if the agent stops.

## Run it

Put these files in one folder that ordinary users cannot write to:

- `install.ps1` and `connector-agent-task.xml` from this folder
- `connector-agent.exe` for the computer's processor, from `agent/dist`
- `settings.json`, made from `../settings.example.json`. An upgrade may leave it out to keep the installed one.

Run it elevated, or as SYSTEM from the device management tool, in 64-bit Windows PowerShell 5.1. Intune starts a 32-bit one unless told otherwise.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

It stops at the first error and writes the reason to the error output. Running it again is safe.

| Exit code | Meaning                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------- |
| 0         | The agent is running and a policy file is in place. This does not show that it reached the server.         |
| 1         | An unexpected error, or PowerShell is not elevated or not version 5.1                                       |
| 2         | A file is missing or invalid, or PowerShell is 32-bit. Nothing was changed.                                |
| 3         | A folder could not be moved aside or created safely. Close the programs that use it, and run it again.     |
| 4         | Installed, but after 30 seconds the agent is not running or has written no policy                          |

After a failed first installation the agent may not be running, and the company's own Codex rules may already be moved aside. Treat any code but 0 as a computer without protection. After a failed upgrade the script tries to start the agent again.

## First installation or upgrade

It is an upgrade when a scheduled task named `ConnectorAgent` exists and runs as SYSTEM. The name alone proves nothing: ordinary users can register tasks too, but not ones that run as SYSTEM. A task with that name under another account is removed.

- **First installation**: an existing `ConnectorAgent` folder is always moved aside, whoever owns it, so a `state.json` prepared by a user is never read.
- **Upgrade**: the state is kept. The task is disabled and the agent stopped before the program is replaced, then both are started again. If `ConnectorAgent` no longer has the permissions below, it is moved aside too, and the agent enrolls again.

## Folder permissions

Ordinary users can create folders in `%ProgramData%`, and whoever creates a folder owns it. The agent cannot read or repair Windows permissions, so the script sets them:

| Folder                          | Owner          | SYSTEM and Administrators | Users          | Inherits from parent |
| ------------------------------- | -------------- | ------------------------- | -------------- | -------------------- |
| `%ProgramData%\ConnectorAgent`  | Administrators | Full control              | No access      | No                   |
| `%ProgramData%\OpenAI`          | Administrators | Full control              | Read & execute | No                   |
| `%ProgramData%\OpenAI\Codex`    | Administrators | Full control              | Read & execute | No                   |
| `%ProgramFiles%\ConnectorAgent` | Default        | Default                   | Default        | Yes                  |

- `ConnectorAgent` holds the enrollment key and the credential, so users must not read it.
- `OpenAI` needs the same protection as `Codex`: a user who can rename it can put another policy in its place.
- ChatGPT desktop runs as the user, so users must keep read access to `OpenAI\Codex`.

New folders get these permissions in the call that creates them, so there is no moment with looser ones. The script uses SIDs, which are the same in every display language: `S-1-5-18` is SYSTEM, `S-1-5-32-544` Administrators, `S-1-5-32-545` Users.

An existing `OpenAI` or `Codex` folder is kept only if it is a real folder, SYSTEM or Administrators own it, and users can read it but not change it. On a first installation everything inside `Codex` must pass the same test. Otherwise the folder is renamed to `<name>.moved-aside-<id>`. Its permissions are not repaired, because a user may still hold it open with the right to change them.

Nothing is copied back from a moved folder. If the company had its own rules in `OpenAI\Codex`, or another program kept files in `OpenAI`, look for them there. Delete these folders when they are no longer needed.

## Checks on the first real computer

1. As an ordinary user, create `%ProgramData%\ConnectorAgent\state.json`, `%ProgramData%\OpenAI\Codex\requirements.toml`, and a scheduled task named `ConnectorAgent`. Install. The script must exit with 0, both folders must be moved aside, and the task must run as SYSTEM.
2. Repeat on a clean computer with `%ProgramData%\OpenAI` as a junction to a folder of the user. The junction must be moved aside and its target left unchanged.
3. Compare `icacls` for the three `%ProgramData%` folders with the table, and `(Get-Acl <folder>).Owner`.
4. As an ordinary user, try to create a file in each of the four folders, and to rename or delete each folder. Everything must fail. Reading `ConnectorAgent\settings.json` must fail, and reading `OpenAI\Codex\requirements.toml` must work.
5. Run the script again. It must print `Upgrading.`, exit with 0, and move nothing aside. `status` must still show the applied version, and the server must not show a second computer.
6. As an ordinary user, hold `requirements.toml` open without sharing while a new policy arrives:

   ```powershell
   $file = [IO.File]::Open("$env:ProgramData\OpenAI\Codex\requirements.toml", 'Open', 'Read', 'None')
   # Publish a new policy, look at the dashboard, then:
   $file.Close()
   ```

   Expect `write_failed` while the file is held, and the new policy soon after it is closed.
7. Install through the device management tool as SYSTEM, once on a computer with another display language, and check that the tool shows the exit code.
8. Restart the computer. The agent must run before anyone signs in.

## Messages

A scheduled task keeps no log. To see the messages, disable and stop the task, run `connector-agent.exe once` in an elevated prompt, then enable the task again.
