---
name: branch-creator
description: Create a new git branch from the latest origin/main before starting work. ALWAYS use this skill when the user asks to do something "in a new branch", "on a new branch", "in a separate branch", "create a branch for", or otherwise wants the work isolated on a fresh branch.
---

# Branch Creator

Whenever the user asks to do work in a new branch, create it from the **latest `origin/main`** — never from the current branch or a stale local `main`.

## Steps

1. Check for uncommitted changes:
   ```bash
   git status --porcelain
   ```
   If the working tree is dirty, stop and ask the user whether to stash, commit, or carry the changes over. Do not discard anything.

2. Fetch the latest main:
   ```bash
   git fetch origin main
   ```

3. Pick a branch name using the conventional prefix that matches the task, in kebab-case:
   - `feat/` — new functionality
   - `fix/` — bug fixes
   - `refactor/` — restructuring without behavior change
   - `test/` — tests only
   - `chore/` — tooling, config, deps
   - `ci/` — CI/CD
   - `docs/` — documentation

   Example: "add a timer to the quiz in a new branch" → `feat/quiz-timer`.
   If the user gave a name, use it as-is.

   For a GitHub issue put its number first: `<prefix>/<N>-<slug>` (e.g. `fix/18-logo-flash`).
   `create-pr` reads the ticket number from it. Starting a ticket is the `start-ticket` skill.

4. Create and switch to the branch from `origin/main`, without tracking it:
   ```bash
   git switch --no-track -c <branch-name> origin/main
   ```
   If the name already exists locally or on origin, ask the user before reusing it or pick a distinct name.

5. Report the branch name in one line, then do the requested work on it.

## Rules

- Base is ALWAYS `origin/main`, freshly fetched.
- Do not push or open a PR unless the user asks. If they asked for a PR too, finish the work and then use the `create-pr` skill.
