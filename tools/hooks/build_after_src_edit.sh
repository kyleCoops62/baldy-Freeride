#!/bin/bash
# Claude Code PostToolUse hook (11-28): after an Edit/Write to a file under src/, rebuild baldy.html (tools/build.py: node --check + ESLint
# when installed). On a failure the build output goes to stderr with exit 2, so the agent sees it right away.
f=$(python3 -c 'import json,sys; d=json.load(sys.stdin); print((d.get("tool_input") or {}).get("file_path",""))' 2>/dev/null)
case "$f" in */src/*) ;; *) exit 0;; esac
root="$(cd "$(dirname "$0")/../.." && pwd)"
out=$(cd "$root" && python3 tools/build.py 2>&1) || { echo "$out" | tail -20 >&2; exit 2; }
exit 0
