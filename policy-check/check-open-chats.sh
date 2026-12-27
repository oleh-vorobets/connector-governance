#!/bin/bash
# usage: check-open-chats.sh [codex version]
# Build the agent first (make build in agent/). Prints PASS/FAIL lines and exits 1 if any check failed.
set -e
version=${1:-0.180.0}
cd "$(dirname "$0")"
docker image inspect "codex-lab:$version" >/dev/null 2>&1 || docker build -q --build-arg CODEX_VERSION="$version" -t "codex-lab:$version" .
arch=$(docker image inspect --format '{{.Architecture}}' "codex-lab:$version")
agent="$PWD/../agent/dist/linux-$arch/connector-agent"
[ -f "$agent" ] || { echo "Missing $agent: run make build in agent/" >&2; exit 1; }
exec docker run --rm --name "open-chats-check-$$" -e PYTHONDONTWRITEBYTECODE=1 -v "$PWD":/lab:ro -v "$agent":/agent:ro \
  "codex-lab:$version" bash -c 'install -m 0755 /agent /usr/local/sbin/connector-agent && exec python3 /lab/check_open_chats.py'
