# Pre-Delivery Self-Check

After writing a document, go through every item and fix whatever you find before delivering. Do not write the findings into the document or report them to the user one by one; only problems you cannot resolve yourself (for example, contradictory requirements) go into PRD Section 10, Open Questions.

These checks come from real mistakes seen in the reference examples: epic story points not matching the sum of their stories, PRD and backlog naming different stacks, and skipped section numbers.

## A. PRD self-check (always)

**Structure**

- [ ] All 11 sections present, numbered 1–11 without gaps
- [ ] A Status line under the title that matches the real state of Sections 6 and 11
- [ ] Output language matches the user's; IDs, story points and API paths unchanged

**Numbers**

- [ ] Each epic's Story Points in the Epic Overview equals the sum of its stories' points
- [ ] Every story point value is 1 / 2 / 3 / 5 / 8; nothing at 13 or above
- [ ] Every Sprint Planning table's Cumulative column adds up row by row, and the last row equals the sprint total
- [ ] Each Target Sprint in the Epic Overview matches the actual schedule in Section 7

**Content**

- [ ] Every story has As a / I want to / So that, acceptance criteria, story points and a priority
- [ ] Every P0 epic has a Core flow with at least one exception branch
- [ ] Section 4 priorities match each story's Priority; 1.4 Out of scope lines up with P2
- [ ] Metrics in 1.5 and Section 5 are measurable (have numbers)
- [ ] 5.5 Accessibility & Privacy is filled in for this product

**Stack and prerequisites**

- [ ] With no architecture document and no user-stated stack, Section 6 is entirely `[TBD — pending architecture design]` with the Pending notice at the top, and no guessed technology names
- [ ] Versions in Section 6 come only from the architecture document or the user; self-written versions are marked "needs verification" with the date
- [ ] The ✅ / ⬜ marks for the three prerequisites in Section 11 match reality
- [ ] Everything that rests on an assumption is in 1.4 Assumptions or Section 10, Open Questions

## B. Backlog self-check (only when a backlog was generated)

**Prerequisites**

- [ ] The architecture and database design documents were both provided, PRD Section 6 is filled in, and the PRD status line and Section 11 are updated

**Coverage**

- [ ] Every story in PRD Section 7 has tasks under its sprint in the backlog; Future Iteration covers the remaining stories
- [ ] Every acceptance criterion in the PRD is covered by at least one task
- [ ] Every story with backend work has a unit test task

**IDs and dependencies**

- [ ] Task IDs are unique and follow `B/F + story number + sequence`
- [ ] Every ID in Dependencies exists in the document
- [ ] No circular dependencies; no task depends on a task in a later sprint
- [ ] Every task is 0.5–5 hours

**Numbers**

- [ ] Each Sprint Task Summary's task list contains all of that sprint's tasks, and Total hours equals the sum of the rows
- [ ] Sprint total hours equals the sum of both roles

**Consistency**

- [ ] Frameworks, component libraries, state management and ORM in the tasks match PRD Section 6 exactly
- [ ] Table names, entity names and fields match the database design document; API path style matches the architecture document
- [ ] The appendix API list maps one-to-one to the endpoints used in tasks, nothing extra and nothing missing

**Critical Path & Start Order**

- [ ] Every scheduled sprint has all three parts: Start order, Cross-role blockers, Critical path
- [ ] Tasks under Start now really have no dependencies within the same sprint
- [ ] Earliest unblock is accumulated along the recommended order of the role being waited on
- [ ] The critical path's hour total is correct, and it really is the longest dependency chain
- [ ] The document has no dependency tree diagrams and no week-by-week timeline table
