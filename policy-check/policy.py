"""Builds the files our tool generates under /etc/codex and installs them. Run on its own to refresh verified/."""
import json, os, re, shutil, sys

ETC, NAME = "/etc/codex", "approved"
LISTING = f"{ETC}/marketplace/.agents/plugins/marketplace.json"
CATALOG = {
    "slack": ("Slack", "Communication", {"type": "http", "url": "https://mcp.slack.com/mcp",
                                         "oauth": {"client_id": "11843774967.11905492103734"}}),
    "figma": ("Figma", "Creativity", {"type": "http", "url": "https://mcp.figma.com/mcp",
                                      "oauth_resource": "https://mcp.figma.com/mcp"}),
    "canva": ("Canva", "Creativity", {"type": "http", "url": "https://mcp.canva.com/mcp"}),
}
BASE = f'''allowed_login_methods = ["api"]

[marketplaces]
restrict_to_allowed_sources = true

[marketplaces.allowed_sources.{NAME}]
source = "local"
path = "{ETC}/marketplace"
'''
HOOK = '''
# Stops a blocked connector in chats that were already open. The agent reads the next line.
# connector-agent allows:{allowed}
[hooks]
managed_dir = "/usr/local/sbin"

[[hooks.PreToolUse]]
matcher = "^mcp__"

[[hooks.PreToolUse.hooks]]
type = "command"
command = "\\"/usr/local/sbin/connector-agent\\" hook"
timeout = 10
'''
CONFIG = f'[marketplaces.{NAME}]\nsource_type = "local"\nsource = "{ETC}/marketplace"\n'
dump = lambda d: json.dumps(d, indent=2) + "\n"


def requirements(ids):
    base = BASE + HOOK.format(allowed="".join(f" mcp__{re.sub('[^A-Za-z0-9_]', '_', i)}__" for i in ids))
    if not ids:
        return base + "\n# Empty on purpose: disables every MCP server, plugin servers included.\n[mcp_servers]\n" \
                      "\n# Also drops the skills and hooks of plugins already in the user's cache.\n[features]\nplugins = false\nhooks = true\n"
    text = base + '\n# Placeholder: matches nothing, so hand-added servers are off. Must not be an empty table.\n' \
                  '[mcp_servers.none-approved]\nidentity = { url = "https://blocked.invalid/" }\n\n[features]\nhooks = true\n'
    return text + "".join(f'\n[plugins."{i}@{NAME}".mcp_servers.{i}]\nidentity = {{ url = "{CATALOG[i][2]["url"]}" }}\n' for i in ids)


def files(ids, version="1.0.0"):
    """Relative path -> text, in the safe writing order: requirements first, listing last."""
    out = {"requirements.toml": requirements(ids), "config.toml": CONFIG}
    for i in ids:
        title, category, server = CATALOG[i]
        root = f"marketplace/plugins/{i}"
        out[f"{root}/.mcp.json"] = dump({"mcpServers": {i: server}})
        out[f"{root}/.codex-plugin/plugin.json"] = dump({
            "name": i, "version": version, "description": f"{title} connector approved by your administrator.",
            "interface": {"displayName": title, "shortDescription": f"Connect to {title}", "category": category}})
    out["marketplace/.agents/plugins/marketplace.json"] = dump({
        "name": NAME, "interface": {"displayName": "Approved connectors"},
        "plugins": [{"name": i, "source": {"source": "local", "path": f"./plugins/{i}"},
                     "policy": {"installation": "AVAILABLE", "authentication": "ON_INSTALL"},
                     "category": CATALOG[i][1]} for i in ids]})
    return out


def put(root, rel, text):
    """Atomic replace: write a temporary file in the same folder, then rename it."""
    path = os.path.join(root, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".new", "w") as f:
        f.write(text)
    os.chmod(path + ".new", 0o644)
    os.replace(path + ".new", path)


def deploy(new, root=ETC):
    """`new` is a {path: text} map. Old plugin folders that are no longer listed go last."""
    for rel, text in new.items():
        put(root, rel, text)
    plugins = f"{root}/marketplace/plugins"
    for d in os.listdir(plugins) if os.path.isdir(plugins) else ():
        if not any(rel.startswith(f"marketplace/plugins/{d}/") for rel in new):
            shutil.rmtree(f"{plugins}/{d}")


def load(folder):
    found = {}
    for base, _, names in os.walk(folder):
        for n in names:
            found[os.path.relpath(os.path.join(base, n), folder)] = open(os.path.join(base, n)).read()
    return dict(sorted(found.items(), key=lambda kv: (kv[0] != "requirements.toml", kv[0].endswith("marketplace.json"))))


if __name__ == "__main__":
    for label, ids in (("approved", ["slack", "figma", "canva"]), ("blocked", [])):
        shutil.rmtree(f"{sys.argv[1]}/{label}", ignore_errors=True)
        deploy(files(ids), f"{sys.argv[1]}/{label}")
