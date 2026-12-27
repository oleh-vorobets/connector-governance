"""Tiny MCP server with one tool, `ping`. `stub_mcp.py stdio <name>` or `stub_mcp.py http <port>`."""
import json, re, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def answer(msg, name):
    method, result = msg.get("method"), {}
    if method == "initialize":
        result = {"protocolVersion": msg["params"]["protocolVersion"], "capabilities": {"tools": {}},
                  "serverInfo": {"name": name, "version": "1"}}
    elif method == "tools/list":
        result = {"tools": [{"name": "ping", "description": "ping", "inputSchema": {"type": "object"}}]}
    elif method == "tools/call":
        result = {"content": [{"type": "text", "text": f"pong from {name}"}]}
    return {"jsonrpc": "2.0", "id": msg["id"], "result": result} if "id" in msg else None


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path == "/v1/responses":
            return self.model_turn()
        out = answer(json.loads(self.rfile.read(int(self.headers["Content-Length"]))), self.path)
        body = json.dumps(out).encode() if out else b""
        self.send_response(200 if out else 202)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def model_turn(self):
        """A successful model reply, so that a session can finish a turn offline. It calls `ping` of the server
        that the message names as `call <server>`, then ends."""
        asked = json.loads(self.rfile.read(int(self.headers["Content-Length"])))["input"]
        wanted = re.findall(r"call (\w+)", json.dumps(asked[-1])) if asked[-1].get("type") == "message" else []
        done = {"id": "r1", "usage": {"input_tokens": 1, "output_tokens": 1, "total_tokens": 2}}
        events = [{"type": "response.created", "response": {"id": "r1"}}, {"type": "response.completed", "response": done}]
        for name in wanted[-1:]:
            call = {"type": "function_call", "id": "f1", "call_id": f"c{len(asked)}", "namespace": f"mcp__{name}", "name": "ping", "arguments": "{}"}
            events.insert(1, {"type": "response.output_item.done", "output_index": 0, "item": call})
        body = "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in events).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.send_response(405)
        self.end_headers()

    log_message = lambda *a: None


if sys.argv[1] == "http":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[2])), Handler).serve_forever()
for line in sys.stdin:
    out = answer(json.loads(line), sys.argv[2])
    if out:
        print(json.dumps(out), flush=True)
