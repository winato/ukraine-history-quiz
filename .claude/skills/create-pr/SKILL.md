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

4. Push the branch:
   ```bash
   git push -u origin HEAD
   ```

5. Check whether a PR already exists for this branch:
   ```bash
   gh pr view --json url,state 2>/dev/null
   ```
   If an open PR exists, report its URL and stop: the push already updated it.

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

7. Create the PR, passing the body via heredoc:
   ```bash
   gh pr create --base main --title "<title>" --body "$(cat <<'EOF'
   <body>
   EOF
   )"
   ```

8. Report the PR URL in one line.

## Rules

- Base is ALWAYS `main`.
- Never merge the PR, enable auto-merge, or force-push.
- Never mention `@users` in the PR body unless the user asks.
