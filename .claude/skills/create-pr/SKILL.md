---
name: create-pr
description: Commit, push the current branch and open a GitHub pull request against main using the gh CLI. ALWAYS use this skill when the user asks to "open a PR", "create a PR", "create an MR", "push and open a PR", "make a pull request", or asks to do work "and open a PR".
---

# Create PR

Turn the current branch's work into a GitHub pull request against `main`.

## Steps

1. Verify the GitHub CLI is authenticated:
   ```bash
   gh auth status
   ```
   If not logged in, stop and tell the user to run `gh auth login` in their terminal. Do not try to log in for them.

2. Check the current branch:
   ```bash
   git branch --show-current
   ```
   If it is `main`, stop and use the `branch-creator` skill first: never open a PR from `main`.

3. If there are uncommitted changes (`git status --porcelain`), review them with `git diff` and commit:
   - Stage files explicitly by path, never `git add -A`. Do not stage secrets (`.env`, credentials, `.claude/settings.local.json`).
   - Conventional commit message matching the branch prefix: `feat: …`, `fix: …`, `chore: …`, `test: …`, etc.
   - End the message with the commit attribution line from the current session's instructions.

4. Check whether a PR already exists for this branch:
   ```bash
   gh pr view --json url,state 2>/dev/null
   ```
   - **OPEN**: push (step 5), report its URL and stop: the push updates it.
   - **MERGED** or **CLOSED**: do not push to this branch or reopen it. PRs here are squash-merged, so the branch's old commits differ from what landed on `main` and a new PR would show them again. Instead:
     1. `git fetch origin main`
     2. List the commits not yet on `main`: those made after the PR's head commit (`gh pr view --json headRefOid`), i.e. `git log <headRefOid>..HEAD --oneline`.
     3. Create a fresh branch with the `branch-creator` skill (new name, from `origin/main`), then `git cherry-pick <headRefOid>..<old-branch>` to carry only those commits over.
     4. If nothing is left to carry over, tell the user the work is already merged and stop.
     5. Continue from step 5 on the new branch.
   - **No PR**: continue.

5. Push the branch:
   ```bash
   git push -u origin HEAD
   ```

6. Build the PR content from the full branch diff, not only the last commit:
   ```bash
   git log origin/main..HEAD --oneline
   git diff origin/main...HEAD --stat
   ```
   - **Title**: conventional-commit style, under 70 characters.
   - **Body**:
     ```markdown
     ## Summary
     - <what changed and why, 1–4 bullets>

     ## Test plan
     - <how it was verified: typecheck, unit tests, e2e, manual>
     ```
     End the body with the PR attribution line from the current session's instructions.

7. Create the PR with the `automerge` label, passing the body via heredoc:
   ```bash
   gh pr create --base main --label automerge --title "<title>" --body "$(cat <<'EOF'
   <body>
   EOF
   )"
   ```
   Every PR gets the `automerge` label by default: the `automerge.yml` workflow then squash-merges it once the required checks pass. Leave the label off only when the user says not to auto-merge (e.g. "без automerge", "don't merge", draft or WIP PRs).

8. Report the PR URL in one line, noting whether `automerge` is on.

## Rules

- Base is ALWAYS `main`.
- `automerge` label by default (see step 7); it is the only way auto-merge gets turned on.
- Never merge the PR yourself, run `gh pr merge`, or force-push.
- Never mention `@users` in the PR body unless the user asks.
