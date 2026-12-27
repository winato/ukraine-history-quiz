#!/usr/bin/env bash
# PreToolUse (Bash) for the reviewer agent: blocks commands that change the repo, the DB or GitHub.
# Best-effort pattern check on top of the agent having no Edit/Write tools.
set -uo pipefail

# Without jq the hook would read an empty input and silently let everything through
command -v jq >/dev/null || { echo "Blocked: jq is not installed, so the read-only check cannot read the command. Install it (brew install jq)." >&2; exit 2; }

command_text="$(jq -r '.tool_input.command // empty')"
# Redirections to /dev/null and fd duplication are harmless; strip them before looking for writes
normalized="$(printf '%s' "$command_text" | sed -E 's/[0-9]*>>?[[:space:]]*\/dev\/null//g; s/[0-9]*>&[0-9]+//g')"

blocked_patterns=(
  '(^|[;&|[:space:]])git[[:space:]]+(-C[[:space:]]+[^[:space:]]+[[:space:]]+)?(commit|checkout|switch|reset|restore|stash|push|pull|merge|rebase|cherry-pick|revert|clean|add|rm|mv|tag|am|apply|worktree)([[:space:]]|$)'
  '(^|[;&|[:space:]])git[[:space:]]+branch[[:space:]]+-[dDmMcC]'
  '(^|[;&|[:space:]])npm[[:space:]]+(install|i|ci|uninstall|update|add|exec)([[:space:]]|$)'
  '(^|[;&|[:space:]])npm[[:space:]]+run[[:space:]]+(api:|lint:fix|seed|db:|dev|build|generate)'
  '(^|[;&|[:space:]])npx[[:space:]]+(orval|nuxi[[:space:]]+(prepare|build|generate|dev))'
  '--fix([[:space:]]|$)'
  '(^|[;&|[:space:]])(rm|mv|cp|touch|mkdir|rmdir|tee|truncate|chmod|chown|ln|docker|mongosh)([[:space:]]|$)'
  '(^|[;&|[:space:]])(sed|perl)[[:space:]]+(-[a-zA-Z]*i|--in-place)'
  '(^|[;&|[:space:]])gh[[:space:]]+(pr|issue)[[:space:]]+(create|merge|edit|comment|close|reopen|review|ready|lock|delete)'
  '(^|[;&|[:space:]])gh[[:space:]]+api.*(-X|--method)[[:space:]]*(POST|PUT|PATCH|DELETE)'
  "(^|[^-=<>\"'])>>?[[:space:]]*[^[:space:]&=>]"
)

matched_pattern="$(printf '%s\n' "${blocked_patterns[@]}" | while IFS= read -r pattern; do
  printf '%s' "$normalized" | grep -Eq -- "$pattern" && { printf '%s' "$pattern"; break; }
done)"

if [[ -n "$matched_pattern" ]]; then
  echo "Blocked: the reviewer is read-only. Use read-only git (status, diff, log, show), grep, and the read-only npm checks (test, typecheck, lint)." >&2
  exit 2
fi
exit 0
