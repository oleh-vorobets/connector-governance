"""Pass/fail check of what a policy change does to a chat that stays open. Needs the agent at AGENT."""
import sys; sys.path.insert(0, "/lab")
from probes import *
import policy

AGENT, URL, failed = "/usr/local/sbin/connector-agent", f"http://127.0.0.1:{PORT}", 0
policy.CATALOG.clear()
policy.CATALOG.update({i: (i, "Productivity", {"type": "http", "url": f"{URL}/{i}"}) for i in ("chat", "team-files", "late")})
MODEL = f'model = "x"\nmodel_provider = "stub"\n[model_providers.stub]\nname = "stub"\nbase_url = "{URL}/v1"\nwire_api = "responses"\n'
REFUSED = "Your company has not approved this connector."


def check(name, ok, detail=""):
    global failed
    failed += not ok
    print("PASS" if ok else "FAIL", name, "" if ok else f"\n       {str(detail)[:500]}", flush=True)


def publish(*ids):
    publish.version += 1
    policy.deploy(policy.files(ids, f"{publish.version}.0.0"))


publish.version = 0


def open_chat(s):
    chat = s.call("thread/start", {"cwd": WORK, "approvalPolicy": "never", "sandbox": "danger-full-access"})["thread"]["id"]
    s.drain(2)
    return chat


def ask(s, chat, server):
    """Have the model call the server's tool; return what the model was told."""
    seen = len(s.notes)
    s.call("turn/start", {"threadId": chat, "input": [{"type": "text", "text": f"call {server.replace('-', '_')}"}]})
    end = time.time() + 20
    while time.time() < end and not any(n.get("method") == "turn/completed" for n in s.notes[seen:]):
        s.drain(0.3)
    turns = s.call("thread/read", {"threadId": chat, "includeTurns": True})
    path = turns["thread"]["path"]
    outputs = [l for l in open(path) if '"function_call_output"' in l]
    return outputs[-1] if outputs else "no answer"


start_http_stub(), reset()
write(f"{CODEX}/config.toml", MODEL, "alice")
publish("chat", "team-files")
with Server() as s:
    for i in ("chat", "team-files"):
        install(s, i, policy.LISTING)
    chat = open_chat(s)
    check("approved connectors answer", all(f"pong from /{i}" in ask(s, chat, i) for i in ("chat", "team-files")))

    publish("team-files")
    told = ask(s, chat, "chat")
    check("a blocked connector is refused in the open chat", REFUSED in told and "pong" not in told, told)
    told = ask(s, chat, "team-files")
    check("the other one still answers there", "pong from /team-files" in told, told)

    publish("chat", "team-files", "late")
    told = ask(s, chat, "chat")
    check("approved again, it answers in the same chat", "pong from /chat" in told, told)
    install(s, "late", policy.LISTING)
    s.drain(2)
    told = ask(s, chat, "late")
    check("a newly approved connector works in the open chat once installed", "pong from /late" in told, told)

    publish()
    told = [ask(s, chat, i) for i in ("chat", "team-files", "late")]
    check("with nothing approved, all are refused", all(REFUSED in t for t in told), told)

    publish("chat")
    rm(AGENT)
    told = ask(s, chat, "chat")
    check("without the agent, an approved connector still answers", "pong from /chat" in told, told)
print(f"\n{'FAILED: ' + str(failed) if failed else 'ALL PASSED'}")
sys.exit(failed > 0)
