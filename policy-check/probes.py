"""What Codex lists, installs and enables, as seen through its app-server and CLI."""
from codex import *

CURATED = f"{CODEX}/.tmp/plugins/.agents/plugins/api_marketplace.json"
PORT = 9100


def start_http_stub():
    subprocess.Popen(["python3", "/lab/stub_mcp.py", "http", str(PORT)])
    time.sleep(0.5)


def wait_catalog(s, secs=60):
    """The official catalog is cloned in the background after start."""
    end = time.time() + secs
    while time.time() < end:
        if any(m["name"] == "openai-api-curated" for m in s.call("plugin/list", {}).get("marketplaces", [])):
            return True
        time.sleep(2)
    return False


def plugins(s, **params):
    r = s.call("plugin/list", params)
    if "marketplaces" not in r:
        return r
    out = {m["name"]: (len(m["plugins"]), [p["name"] for p in m["plugins"]][:4],
                       {p["name"]: "on" if p["enabled"] else "off" for p in m["plugins"] if p["installed"]})
           for m in r["marketplaces"]}
    return out, r["marketplaceLoadErrors"]


def install(s, name, path):
    r = s.call("plugin/install", {"marketplacePath": path, "pluginName": name})
    return "OK" if "authPolicy" in r else r


def mcp(s):
    r = s.call("mcpServerStatus/list", {"detail": "toolsAndAuthOnly"})
    if "data" not in r:
        return r
    return [(d["name"], d["pluginId"], d["httpOrigin"], list(d["tools"]), (d["toolsError"] or "")[-60:])
            for d in r["data"]]


def show(title, *vals):
    print(f"\n## {title}")
    for v in vals:
        print("  ", v if isinstance(v, str) else json.dumps(v))


def show_files():
    for p in (REQ, SYS, f"{CODEX}/config.toml"):
        print(f"--- {p}\n" + (open(p).read().rstrip() if os.path.exists(p) else "(absent)"))


def table(args="", cwd=WORK):
    """Status of every MCP server as the CLI resolves it."""
    code, out = sh(f"codex {args} mcp list --json", cwd=cwd)
    try:
        rows = json.loads(out[out.index("[\n") if "[\n" in out else out.index("["):])
        return {r["name"]: "ENABLED " + str(r["transport"].get("url") or r["transport"].get("command")) if r["enabled"]
                else "disabled: " + str(r.get("disabled_reason")) for r in rows}
    except ValueError:
        return code, out


def thread_tools(s, call=(), **params):
    """Start a session (no model call), then list live tools and call `ping` on the named servers."""
    t = s.call("thread/start", {"cwd": WORK, **params})
    if "thread" not in t:
        return t
    tid = t["thread"]["id"]
    s.drain(3)
    r = s.call("mcpServerStatus/list", {"detail": "toolsAndAuthOnly", "threadId": tid})
    out = {d["name"]: [d["runtimeStatus"], list(d["tools"])] for d in r.get("data", [])}
    calls = {n: s.call("mcpServer/tool/call", {"threadId": tid, "server": n, "tool": "ping", "arguments": {}}) for n in call}
    return out, calls
