---
name: start-ticket
description: Start work on a GitHub issue - fresh branch, assign to me, move to "In progress", write a plan, ask open questions, then show the "Implement" gate (buttons) before coding. ALWAYS use this skill when the user says "start ticket", "take ticket", "pick up issue", "work on #N", "возьми тикет", "начни тикет" or pastes a GitHub issue URL / number to begin work on.
---

# Start Ticket

Phase 1 of a ticket: **prepare** (branch, board, plan, questions), ending with a gate the user answers with a
button (CLAUDE.md "Workflow → Gates"). Phase 2 is the `implement-ticket` skill, phase 3 `create-pr`.

## Phase 1: prepare

1. **Read the ticket.** Accept a URL (`https://github.com/<owner>/<repo>/issues/<N>`), `#N` or `N`.
   ```bash
   gh issue view <N> --json number,title,body,labels,state,assignees,comments,url
   ```
   - URL for another repo than `gh repo view` → stop and say so.
   - `CLOSED` → stop and ask whether to reopen or skip.
   - Assigned to someone other than `@me` → ask before taking it over.

2. **Branch.** Follow the `branch-creator` skill (clean tree check, fresh `origin/main`,
   `git switch --no-track -c`), with the ticket naming rule:
   `<prefix>/<N>-<short-kebab-slug>`, slug 2–4 words from the title.
   - Prefix from labels: `bug` → `fix/`, `enhancement` → `feat/`, `documentation` → `docs/`;
     otherwise infer from the body (see `branch-creator` prefixes).
   - Example: #18 "Logo click flashes the landing page for signed-in users" → `fix/18-logo-flash`.
   - The `<N>-` part is required: `create-pr` reads the ticket number from it.
   - If a branch `*/<N>-*` already exists locally or on origin, ask whether to continue on it
     instead of creating a new one.

3. **Assign and move to In progress.**
   ```bash
   gh issue edit <N> --add-assignee @me
   .claude/scripts/ticket-status.sh <N> "In progress"
   ```
   If the status script fails (missing `project` scope, no board linked, no such Status option),
   report its message in one line and continue: the board is not a blocker for planning.
   For a missing scope, tell the user to run `gh auth refresh -s project` themselves.

4. **Plan.** Read the code the ticket touches (and the files it names) before writing anything.
   Write the plan to `docs/plans/<N>-<slug>.md` (gitignored):
   ```markdown
   # #<N> <title>

   <ticket URL>

   ## Approach
   <the chosen fix/feature design, 2–6 sentences; why this option over the ticket's alternatives>

   ## Changes
   - `path/to/file` — what changes
   - new `app/components/Foo/` — fe-architect component, ...

   ## Tests
   - unit: ...
   - e2e: ...

   ## Acceptance criteria
   - [ ] copied from the ticket, plus anything implied

   ## Open questions
   - ...
   ```
   Apply project rules while planning: contract changes go through `shared/contract/` +
   `npm run api:generate`; Vue components via `fe-architect`; SCSS via `scss-order`.

5. **Report and ask.** In the reply: branch name, board status result, a short plan summary
   (approach + changed files, not the whole file) and the plan's path.
   - Ask only questions whose answer changes the implementation. If the ticket offers options
     (e.g. "nuxt-auth guest mode or own middleware"), recommend one and ask with
     `AskUserQuestion`, recommended option first. Pick conventional defaults silently and list them.
   - Update the plan file with the answers.

6. **Gate.** Call `AskUserQuestion` (header `Next step`), with the plan path in the question:
   - **Implement (Recommended)**: run the `implement-ticket` skill, inline.
   - **Implement with agents**: run `implement-ticket` in agent mode (be-dev → fe-dev → unit-tester → e2e-tester →
     reviewer). Agents are costly: offer it, never pick it for the user.
   - **Edit the plan**: the user says what to change in "Other"; update the plan file, then ask this gate again.
   - **Stop here**: end the turn; the branch and plan stay for later.

   Write no code, no commits, no pushes before the user presses an Implement button.

## Rules

- Never skip the gate, even for a one-line ticket.
- Never change the ticket's title, body or labels; comment on it only if the user asks.
- One ticket per branch. A second "start ticket" with uncommitted work on the current one →
  ask what to do with that work first (the `branch-creator` dirty-tree rule).
