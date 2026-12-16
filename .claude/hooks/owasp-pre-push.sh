#!/usr/bin/env bash
# Claude Code PreToolUse hook: runs the OWASP guardrails before any `git push`.
# Exit 2 blocks the tool call and shows stderr to the agent; any other command passes through.
input=$(cat)
command=$(printf '%s' "$input" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)
case "$command" in
  *"git push"*) ;;
  *) exit 0 ;;
esac
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
if ! out=$("$root/scripts/owasp-check.sh" 2>&1); then
  printf 'Push blocked by the OWASP guardrails. Fix the failures (see .claude/skills/owasp-check/SKILL.md):\n%s\n' "$out" >&2
  exit 2
fi
printf 'OWASP guardrails passed. Before pushing, also run the owasp-check skill review of the diff.\n' >&2
exit 0
