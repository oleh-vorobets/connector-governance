#!/bin/bash
# usage: check.sh <folder> [codex version] [expected ids, comma separated; "" for none]
# <folder> mirrors /etc/codex. Prints PASS/FAIL lines and exits 1 if any check failed.
set -e
folder=$(cd "$1" && pwd); version=${2:-0.180.0}
cd "$(dirname "$0")"
docker image inspect "codex-lab:$version" >/dev/null 2>&1 || docker build -q --build-arg CODEX_VERSION="$version" -t "codex-lab:$version" .
exec docker run --rm --name "policy-check-$$" -e PYTHONDONTWRITEBYTECODE=1 -v "$PWD":/lab:ro -v "$folder":/candidate:ro \
  "codex-lab:$version" python3 /lab/check_folder.py ${3+"$3"}
