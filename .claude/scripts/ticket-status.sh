#!/usr/bin/env bash
# Sets the Status field of a GitHub issue on the repo's Projects v2 board.
# Adds the issue to the board first if it isn't there yet.
#
# Usage: .claude/scripts/ticket-status.sh <issue-number> "<status>"
#   e.g. .claude/scripts/ticket-status.sh 18 "In progress"
#
# The board is the project linked to this repo. If several are linked, set
# TICKET_PROJECT_NUMBER to pick one. The status name is matched case-insensitively
# against the options of the board's "Status" field.
#
# Needs the `project` scope on the gh token: gh auth refresh -s project
set -euo pipefail

issue_number="${1:?usage: ticket-status.sh <issue-number> <status>}"
status_name="${2:?usage: ticket-status.sh <issue-number> <status>}"

owner="$(gh repo view --json owner --jq .owner.login)"
repo="$(gh repo view --json name --jq .name)"

lookup="$(gh api graphql \
  -f owner="$owner" -f repo="$repo" -F number="$issue_number" \
  -f query='
query($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    issue(number: $number) {
      id
      projectItems(first: 20) { nodes { id project { id } } }
    }
    projectsV2(first: 10) {
      nodes {
        id
        number
        title
        field(name: "Status") {
          ... on ProjectV2SingleSelectField { id options { id name } }
        }
      }
    }
  }
}')"

issue_id="$(jq -r '.data.repository.issue.id // empty' <<<"$lookup")"
[[ -n "$issue_id" ]] || { echo "Issue #$issue_number not found in $owner/$repo" >&2; exit 1; }

projects="$(jq '.data.repository.projectsV2.nodes' <<<"$lookup")"
project_count="$(jq 'length' <<<"$projects")"

if [[ -n "${TICKET_PROJECT_NUMBER:-}" ]]; then
  project="$(jq --argjson n "$TICKET_PROJECT_NUMBER" 'map(select(.number == $n)) | first // empty' <<<"$projects")"
elif [[ "$project_count" == "1" ]]; then
  project="$(jq 'first' <<<"$projects")"
else
  project=""
fi

if [[ -z "$project" ]]; then
  echo "Can't pick a project board for $owner/$repo ($project_count linked):" >&2
  jq -r '.[] | "  #\(.number) \(.title)"' <<<"$projects" >&2
  echo "Link one project to the repo, or set TICKET_PROJECT_NUMBER." >&2
  exit 1
fi

project_id="$(jq -r '.id' <<<"$project")"
field_id="$(jq -r '.field.id // empty' <<<"$project")"
[[ -n "$field_id" ]] || { echo "Project has no single-select \"Status\" field" >&2; exit 1; }

option_id="$(jq -r --arg name "$status_name" \
  '.field.options | map(select((.name | ascii_downcase) == ($name | ascii_downcase))) | first | .id // empty' \
  <<<"$project")"
if [[ -z "$option_id" ]]; then
  echo "No Status option \"$status_name\". Available: $(jq -r '[.field.options[].name] | join(", ")' <<<"$project")" >&2
  exit 1
fi

item_id="$(jq -r --arg pid "$project_id" \
  '.data.repository.issue.projectItems.nodes | map(select(.project.id == $pid)) | first | .id // empty' \
  <<<"$lookup")"

if [[ -z "$item_id" ]]; then
  item_id="$(gh api graphql -f project="$project_id" -f content="$issue_id" \
    -f query='mutation($project: ID!, $content: ID!) {
      addProjectV2ItemById(input: { projectId: $project, contentId: $content }) { item { id } }
    }' --jq '.data.addProjectV2ItemById.item.id')"
fi

gh api graphql -f project="$project_id" -f item="$item_id" -f field="$field_id" -f option="$option_id" \
  -f query='mutation($project: ID!, $item: ID!, $field: ID!, $option: String!) {
    updateProjectV2ItemFieldValue(input: {
      projectId: $project, itemId: $item, fieldId: $field,
      value: { singleSelectOptionId: $option }
    }) { projectV2Item { id } }
  }' --silent

matched_name="$(jq -r --arg id "$option_id" '.field.options[] | select(.id == $id) | .name' <<<"$project")"
echo "#$issue_number → $(jq -r '.title' <<<"$project"): $matched_name"
