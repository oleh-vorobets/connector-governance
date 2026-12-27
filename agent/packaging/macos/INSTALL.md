# Install on macOS

Run as root, from your device management tool. Sign and notarize the binary with your own certificate first.

```sh
dir="/Library/Application Support/ConnectorAgent"
plist=/Library/LaunchDaemons/com.connector-governance.agent.plist
install -d -o root -g wheel -m 0755 "$dir"
install -o root -g wheel -m 0755 connector-agent "$dir/connector-agent"
install -d -o root -g wheel -m 0700 /etc/connector-agent
install -o root -g wheel -m 0600 settings.json /etc/connector-agent/settings.json
install -o root -g wheel -m 0644 com.connector-governance.agent.plist "$plist"
launchctl bootstrap system "$plist"
"$dir/connector-agent" status
```

Keep the binary out of `/usr/local`: Homebrew can make folders there writable for an ordinary user, who could then replace a program that runs as root.

Logs: `/var/log/connector-agent.log`. After changing the settings: `launchctl kickstart -k system/com.connector-governance.agent`.
