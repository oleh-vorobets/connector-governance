# Install on Linux

Run as root, from your device management tool.

```sh
install -o root -g root -m 0755 connector-agent /usr/local/sbin/connector-agent
install -d -o root -g root -m 0700 /etc/connector-agent
install -o root -g root -m 0600 settings.json /etc/connector-agent/settings.json
install -o root -g root -m 0644 connector-agent.service /etc/systemd/system/connector-agent.service
systemctl daemon-reload
systemctl enable --now connector-agent
connector-agent status
```

The agent creates `/etc/codex` and `/var/lib/connector-agent` itself. It refuses settings that another account can write.
It needs `/etc/machine-id`, so give each cloned computer its own.

Logs: `journalctl -u connector-agent`. After changing the settings: `systemctl restart connector-agent`.
