#!/usr/bin/env bash
# PostToolUse (Edit|Write): lints the file Claude just changed and feeds errors back (exit 2).
# Reports only, no --fix: rewriting the file under Claude would invalidate its view of it.
set -uo pipefail

# Without jq the hook would read an empty input and silently let everything through
command -v jq >/dev/null || { echo "jq is not installed, so the lint hook could not read the edited file: run npm run lint yourself and tell the user to install jq (brew install jq)." >&2; exit 2; }

file_path="$(jq -r '.tool_input.file_path // empty')"
project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"

[[ -z "$file_path" || ! -f "$file_path" ]] && exit 0
[[ "$file_path" != "$project_dir"/* ]] && exit 0
case "$file_path" in
  *.ts | *.vue | *.js | *.mjs) ;;
  *) exit 0 ;;
esac
relative_path="${file_path#"$project_dir"/}"
case "$relative_path" in
  app/api/generated/* | openapi/* | .claude/* | node_modules/* | .nuxt/* | .output/*) exit 0 ;;
esac
# The flat config imports .nuxt/eslint.config.mjs, created by `nuxt prepare` (postinstall)
[[ -f "$project_dir/.nuxt/eslint.config.mjs" && -x "$project_dir/node_modules/.bin/eslint" ]] || exit 0

cd "$project_dir" || exit 0
lint_output="$(node_modules/.bin/eslint --no-warn-ignored --cache --cache-location node_modules/.cache/claude-eslint/ "$relative_path" 2>&1)"
lint_status=$?

if [[ $lint_status -eq 1 ]]; then
  echo "ESLint errors in $relative_path (fix them before moving on):" >&2
  echo "$lint_output" >&2
  exit 2
fi
if [[ $lint_status -ne 0 ]]; then
  # ESLint itself failed (config/crash): tell the user, don't block Claude on it
  echo "ESLint could not run on $relative_path: $lint_output" >&2
  exit 1
fi
exit 0
