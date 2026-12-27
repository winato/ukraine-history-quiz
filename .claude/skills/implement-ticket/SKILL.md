---
name: implement-ticket
description: Implement an approved ticket plan from docs/plans/ on its ticket branch - code, tests, checks, self-review - then show the "Create PR" gate. Use when the user presses "Implement" at the start-ticket gate, or says "implement the ticket", "implement the plan", "делай по плану", "реализуй тикет".
---

# Implement Ticket

Phase 2 of a ticket, after `start-ticket` (phase 1) and before `create-pr` (phase 3). Ends with a gate:
the user presses a button instead of typing the next command (CLAUDE.md "Workflow → Gates").

## Steps

1. **Find the plan.** Ticket number from the branch (`^[a-z]+/([0-9]+)-`), plan at `docs/plans/<N>-*.md`.
   No ticket branch or no plan → stop and say so: the plan comes from `start-ticket`.
   Re-read the plan, then the rule files for the areas it touches (`.claude/rules/`).

2. **Implement**, in the mode the user chose at the gate:
   - **Inline** (default): work through **Changes** in order, writing the tests from **Tests** alongside the code.
   - **With agents** (only when the user picked it): the feature order from CLAUDE.md "Agents": `be-dev` →
     `fe-dev` (in parallel with server specs by `unit-tester`) → `unit-tester` → `e2e-tester` → `reviewer`.
     Give each agent the plan path and the previous agent's report; skip agents whose layer the plan
     doesn't touch.

3. **Verify**, fixing failures before moving on:
   ```bash
   npm run typecheck && npm run typecheck:tests
   npm run lint
   npm test
   PLAYWRIGHT_HTML_OPEN=never npm run test:e2e   # when the change touches pages, routing, auth or the plan's e2e list
   ```
   After a contract change, `npm run api:generate` first and check `git status` for the generated files.

4. **Self-review.** Read `git diff origin/main...HEAD` plus the uncommitted diff against the reviewer checklist in
   `.claude/agents/reviewer.md` (in agent mode, the `reviewer` agent already did this: fix its blockers and
   should-fix items). Fix what you find.

5. **Report**: files changed, test results with counts, acceptance criteria from the plan ticked or listed as unmet.
   Don't commit or push in this phase.

6. **Gate.** Call `AskUserQuestion` (header `Next step`):
   - **Create PR (Recommended)**: run the `create-pr` skill.
   - **Show the diff**: print `git diff --stat` and the key hunks, then ask this gate again.
   - **Deeper review**: run the `code-review` skill on the branch at `medium`, fix the confirmed findings, re-run
     step 3, then ask this gate again.
   - **Rework**: the user describes what to change in "Other"; do it, re-run steps 3–5, then ask this gate again.
   With unmet acceptance criteria or a failing check, put **Rework** first as the recommended option and say why
   in the question.

## Rules

- Stay on the ticket branch; one ticket per branch.
- Never skip the gate, even when everything is green: the user decides when the PR is opened.
- Never change the ticket's title, body or labels.
