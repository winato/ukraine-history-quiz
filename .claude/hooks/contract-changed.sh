#!/usr/bin/env bash
# PostToolUse (Edit|Write): after an edit under shared/contract/, reminds Claude that the generated
# spec and client are now stale. Doesn't run the generator itself: contract edits usually come in a series.
set -uo pipefail

# Without jq the hook would read an empty input and silently let everything through
command -v jq >/dev/null || { echo "jq is not installed: the contract-change reminder hook is off. Install it (brew install jq)." >&2; exit 1; }

file_path="$(jq -r '.tool_input.file_path // empty')"
project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"

[[ "$file_path" == "$project_dir"/shared/contract/* ]] || exit 0

jq -n '{
  hookSpecificOutput: {
    hookEventName: "PostToolUse",
    additionalContext: "The API contract changed: run `npm run api:generate` once the contract edits are done, before typecheck or tests, and keep shared/contract/, openapi/ and app/api/generated/ in the same commit (CI job `contract` checks it)."
  }
}'
