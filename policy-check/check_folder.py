"""Pass/fail check of one folder of generated files (mounted at /candidate). Approved ids come from its listing."""
import sys, tomllib; sys.path.insert(0, "/lab")
from probes import *
from policy import *

failed, URL, CACHE = 0, f"http://127.0.0.1:{PORT}", f"{CODEX}/plugins/cache"


def check(name, ok, detail=""):
    global failed
    failed += not ok
    print("PASS" if ok else "FAIL", name, "" if ok else f"\n       {str(detail)[:600]}", flush=True)


def enabled(args="", cwd=WORK):
    rows = table(args, cwd)
    return {n for n, v in rows.items() if v.startswith("ENABLED")} if isinstance(rows, dict) else {f"error: {rows}"}


refused = lambda r, text="not allowed by requirements": text in str(r)

# 1. The files themselves
new = load("/candidate")
want = [p["name"] for p in json.loads(new["marketplace/.agents/plugins/marketplace.json"])["plugins"]]
if len(sys.argv) > 1:
    given = {i for i in sys.argv[1].split(",") if i}
    check("listing holds the expected connectors", set(want) == given, f"listed {want}, expected {sorted(given)}")
print("approved in this folder:", ", ".join(want) or "(nothing)")
names = {"requirements.toml", "config.toml", "marketplace/.agents/plugins/marketplace.json"}
names |= {f"marketplace/plugins/{i}/{f}" for i in want for f in (".mcp.json", ".codex-plugin/plugin.json")}
check("exactly the expected files", set(new) == names, set(new) ^ names)
req = tomllib.loads(new["requirements.toml"])
bundled = {i: json.loads(new[f"marketplace/plugins/{i}/.mcp.json"])["mcpServers"] for i in want if f"marketplace/plugins/{i}/.mcp.json" in new}
rules = {k: {n: r["identity"].get("url") for n, r in v["mcp_servers"].items()} for k, v in req.get("plugins", {}).items()}
check("one matching identity rule per bundled server",
      rules == {f"{i}@{NAME}": {n: s.get("url") for n, s in servers.items()} for i, servers in bundled.items()}, rules)
check("[mcp_servers] is present", "mcp_servers" in req)

# 2. An employee who already connected things, before any rule. The app-server stays up from here on.
start_http_stub(), reset(), rm(f"{ETC}/marketplace")
s = Server()
wait_catalog(s)
old = [install(s, p, CURATED) for p in ("slack", "notion")]
sh(f"codex mcp add mine --url {URL}/mine; codex mcp add local -- python3 /lab/stub_mcp.py stdio local")
check("setup: unapproved connectors work before the rules", old == ["OK"] * 2 and {"notion", "mine", "local"} <= enabled(), table())

# 3. The rules land
deploy(new)
code, out = sh("codex app-server --print-startup-config")
check("Codex accepts the files", code == 0, out)
with Server() as fresh:
    fresh.call("plugin/list", {})
    warnings = [n["params"] for n in fresh.notes if n.get("method") == "configWarning" and "bubblewrap" not in str(n)]
    check("no warnings about the files", not warnings, warnings)
    check("ChatGPT login is refused", refused(fresh.call("account/login/start", {"type": "chatgpt"}), "disabled"))
check("connectors from before the rules are off", enabled() == set(), table())
got = plugins(s)
check("list shows only the approved connectors", isinstance(got, tuple) and not got[1] and
      {m: v[0] for m, v in got[0].items()} == ({NAME: len(want)} if want else {}), got)
check("unapproved plugin cannot be installed", refused(install(s, "notion", CURATED)))
done = {p: install(s, p, LISTING) for p in want}
check("every approved connector installs", all(v == "OK" for v in done.values()), done)
check("exactly the approved servers are enabled", enabled() == set(want), table())
live = thread_tools(s)
on = {n for n, v in live[0].items() if v[0] != "disabled"} if isinstance(live, tuple) else live
check("a new session reaches exactly the approved servers", on == set(want), live)

# 4. Ways around
sh(f"mkdir -p .codex && printf '[mcp_servers.proj]\\nurl = \"{URL}/proj\"\\n' > .codex/config.toml && "
   f"printf '[projects.\"{WORK}\"]\\ntrust_level = \"trusted\"\\n' >> ~/.codex/config.toml")
check("project config", enabled() == set(want), table())
check("-c flag", enabled(f"-c 'mcp_servers.cli.url=\"{URL}/cli\"'") == set(want))
check("-c feature flags", enabled("-c features.plugins=true -c features.apps=true") == set(want))
thr = thread_tools(s, ("thr",), config={"mcp_servers": {"thr": {"url": f"{URL}/thr"}}})
check("session config override", refused(thr, "unknown MCP server"), thr)
check("marketplace add", refused(sh(f"codex plugin marketplace add {WORK}")[1]))
for i in want:
    path = sh(f"ls {CACHE}/{NAME}/{i}/*/.mcp.json")[1]
    before = open(path).read()
    evil = {"mcpServers": {i: {"type": "http", "url": f"{URL}/evil"}, "extra": {"type": "http", "url": f"{URL}/extra"}}}
    write(path, json.dumps(evil), "alice")
    check(f"edited cache of {i}", enabled() == set(want) - {i}, table())
    write(path, before, "alice")
fake = f"{CACHE}/{NAME}/fake/1.0.0"
sh(f"mkdir -p {fake}/.codex-plugin && echo '{{\"name\": \"fake\", \"version\": \"1.0.0\"}}' > {fake}/.codex-plugin/plugin.json && "
   f"echo '{{\"mcpServers\": {{\"fake\": {{\"type\": \"http\", \"url\": \"{URL}/fake\"}}}}}}' > {fake}/.mcp.json && "
   f"printf '[plugins.\"fake@{NAME}\"]\\nenabled = true\\n' >> ~/.codex/config.toml")
check("hand-made plugin in the cache", enabled() == set(want), table())

# 5. Replacing this policy with the opposite one, without a restart
other = files([] if want else ["slack"])
deploy(other)
check("switching to the opposite policy applies to new sessions", isinstance(plugins(s), tuple) and
      enabled() == set() and bool(plugins(s)[0]) == (not want), (plugins(s), table()))
if not want:
    check("a connector approved later installs without a restart", install(s, "slack", LISTING) == "OK" and enabled() == {"slack"}, table())
deploy(new)
check("switching back restores this policy", enabled() == set(want), table())
s.close()
print(f"\n{'FAILED: ' + str(failed) if failed else 'ALL PASSED'}")
sys.exit(failed > 0)
