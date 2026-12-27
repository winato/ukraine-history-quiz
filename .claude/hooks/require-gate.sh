#!/usr/bin/env bash
# Stop hook: once `implement-ticket` ran in this session, the turn that finishes the work must end
# with the "Create PR" gate (AskUserQuestion) or go on to `create-pr`. Blocks the stop once, then lets
# it through (stop_hook_active), so an unrelated answer costs one extra step at most.
set -uo pipefail

# Without jq the hook would read an empty input and silently let everything through
command -v jq >/dev/null || { echo "jq is not installed: the gate check hook is off. Install it (brew install jq)." >&2; exit 1; }

hook_input="$(cat)"
[[ "$(jq -r '.stop_hook_active // false' <<<"$hook_input")" == "true" ]] && exit 0
transcript_path="$(jq -r '.transcript_path // empty' <<<"$hook_input")"
[[ -f "$transcript_path" ]] || exit 0

# Tool calls of this session in order: Skill calls as "skill:<name>", others by tool name
tool_calls="$(jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="tool_use")
  | if .name == "Skill" then "skill:\(.input.skill)" else .name end' "$transcript_path" 2>/dev/null)"

calls_since_implement="$(awk '/^skill:implement-ticket$/ { found = 1; calls = ""; next } found { calls = calls $0 "\n" } END { if (found) printf "%s", calls; else print "NONE" }' <<<"$tool_calls")"

[[ "$calls_since_implement" == "NONE" ]] && exit 0
grep -qxE 'AskUserQuestion|skill:create-pr' <<<"$calls_since_implement" && exit 0

jq -n '{
  decision: "block",
  reason: "implement-ticket ran in this session but no gate was shown since. If the implementation is finished, end with its \"Create PR\" gate (AskUserQuestion, step 6 of implement-ticket). If it is not finished or you were answering something else, say in one line what is left and stop."
}'
