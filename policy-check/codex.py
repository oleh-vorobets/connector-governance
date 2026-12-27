"""Helpers for driving `codex app-server` as the unprivileged user alice. Run as root inside the container."""
import json, os, pwd, queue, re, shutil, subprocess, threading, time

HOME = "/home/alice"
CODEX = f"{HOME}/.codex"
WORK = f"{HOME}/work"
REQ = "/etc/codex/requirements.toml"
SYS = "/etc/codex/config.toml"
FAKE_KEY = "sk-test-not-real"
USER = pwd.getpwnam("alice")


def as_alice():
    os.setgid(USER.pw_gid)
    os.setuid(USER.pw_uid)


def sh(cmd, stdin="", cwd=WORK, timeout=90):
    """Run a shell command as alice and return (exit code, combined output)."""
    env = {"HOME": HOME, "PATH": os.environ["PATH"], "USER": "alice", "TERM": "dumb"}
    try:
        p = subprocess.run(["bash", "-c", cmd], input=stdin, text=True, cwd=cwd, env=env, timeout=timeout,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, preexec_fn=as_alice)
        return p.returncode, p.stdout.strip()
    except subprocess.TimeoutExpired as e:
        return "TIMEOUT", (e.stdout or b"").decode() if isinstance(e.stdout, bytes) else (e.stdout or "")


def write(path, text, owner="root", mode=0o644):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        f.write(text)
    os.chmod(path, mode)
    if owner == "alice":
        os.chown(path, USER.pw_uid, USER.pw_gid)


def rm(path):
    if os.path.lexists(path):
        shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)


def reset(login=True, keep_home=False):
    """No admin files, fresh ~/.codex, fake API key login."""
    rm(REQ), rm(SYS)
    if not keep_home:
        rm(CODEX), rm(WORK)
    for d in (CODEX, WORK):
        os.makedirs(d, exist_ok=True)
        os.chown(d, USER.pw_uid, USER.pw_gid)
    if login:
        print("login:", sh("codex login --with-api-key", FAKE_KEY + "\n"))


class Server:
    """One app-server process. Use as a context manager, then .call(method, params)."""

    def __init__(self, args="", cwd=WORK):
        env = {"HOME": HOME, "PATH": os.environ["PATH"], "USER": "alice"}
        self.p = subprocess.Popen(["bash", "-c", f"exec codex {args} app-server"], cwd=cwd, env=env, text=True,
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                  preexec_fn=as_alice)
        self.q, self.err, self.notes, self.n = queue.Queue(), [], [], 0
        threading.Thread(target=self._out, daemon=True).start()
        threading.Thread(target=self._err, daemon=True).start()
        self.init = self.call("initialize", {"clientInfo": {"name": "lab", "title": "lab", "version": "0"},
                                             "capabilities": {"experimentalApi": True}})
        self.send({"method": "initialized"})

    def _out(self):
        for line in self.p.stdout:
            self.q.put(json.loads(line))
        self.q.put(None)

    def _err(self):
        for line in self.p.stderr:
            self.err.append(re.sub(r"\x1b\[[0-9;]*m", "", line).rstrip())

    def send(self, msg):
        try:
            self.p.stdin.write(json.dumps(msg) + "\n")
            self.p.stdin.flush()
        except BrokenPipeError:
            pass

    def call(self, method, params=None, timeout=60):
        self.n += 1
        self.send({"id": self.n, "method": method, "params": params})
        end = time.time() + timeout
        while time.time() < end:
            try:
                m = self.q.get(timeout=max(0.1, end - time.time()))
            except queue.Empty:
                break
            if m is None:
                time.sleep(0.3)
                return {"error": f"server exited {self.p.wait()}", "stderr": self.err[-5:]}
            if m.get("id") == self.n and "method" not in m:
                return m.get("result", {"error": m.get("error")})
            self.notes.append(m)
        return {"error": "timeout"}

    def drain(self, secs):
        end = time.time() + secs
        while time.time() < end:
            try:
                m = self.q.get(timeout=0.2)
                if m:
                    self.notes.append(m)
            except queue.Empty:
                pass

    def close(self):
        self.p.kill()
        self.p.wait()

    __enter__ = lambda self: self
    __exit__ = lambda self, *a: self.close()
