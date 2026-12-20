# Task Backlog Template

The Task Backlog breaks every user story in the PRD into backend tasks (B*) and frontend tasks (F*). Its structure follows the reference backlog example, with one change: Task Dependency Diagrams and Suggested Development Timeline are replaced by **Critical Path & Start Order** (tables only, no tree diagrams).

**Prerequisites (all required):** an architecture design document, a database design document, and a completed PRD (Section 6 no longer placeholders). Frameworks, entity names, table names, fields and API paths in tasks come from these three documents; never invent them.

- Task IDs, story points, API paths, class names and file names stay unchanged in any output language

---

## 1. Skeleton

```markdown
# Task Assignment Document

# <Product Name>

> **Source documents:** `prd.md` (v<x.y>), `<architecture doc path>`, `<database design doc path>`
> **Last updated:** <YYYY-MM-DD>

---

## Task Assignment Notes

This document breaks down the User Stories from the PRD into concrete frontend and backend development tasks. Each task includes:

- The User Story it belongs to
- Task description
- Acceptance criteria
- Estimated hours
- Dependencies

**Team members:**

- **Backend developer:** <name or "Backend developer">
- **Frontend developer:** <name or "Frontend developer">

**Estimation basis:** <e.g. "Ideal engineering hours for one developer; 1 SP ≈ 2–4 hours; ~15 available hours per developer per week">

---

## Sprint 1 Task Assignments (Week 1–3)

### Epic 1: <Epic Name>

---

#### User Story 1.1: <Story Name> (3 SP)

#### Backend Tasks

**Task B1.1.1: <task name starting with a verb>**

- **Description:** <one sentence: what, and in which layer>
- **Acceptance criteria:**
    - [ ]  <verifiable completion criterion>
- **Estimated hours:** <0.5–5> hours
- **Dependencies:** <list of task IDs, or None>

#### Frontend Tasks

**Task F1.1.1: <...>**

(same fields as above)

---

### Sprint 1 Task Summary

| Developer | Task list | Total hours |
| --- | --- | --- |
| **Backend** | B1.1.1, B1.1.2, ... | **<total> hours** |
| **Frontend** | F1.1.1, F1.1.2, ... | **<total> hours** |

**Sprint 1 total hours:** <sum of both rows> hours

---

## Sprint 2 Task Assignments (Week 4–6)

(same as above)

---

## Future Iteration Task Assignments (Sprint 3+)

(same as above, ending with a Future Iteration Task Summary)

---

## Critical Path & Start Order

### Sprint 1

**Start order:**

| Role | Start now | Then, in order |
| --- | --- | --- |

**Cross-role blockers:**

| Waiting task | Waits for | Earliest unblock | Workaround |
| --- | --- | --- | --- |

**Critical path:** <task chain> = **<total> hours**

<one or two sentences: which step on the critical path is most likely to slip, and which stories a delay affects>

### Sprint 2

(same as above)

---

## Appendix: API Endpoint List

### <Module> API

| Method | Path | Description |
| --- | --- | --- |
```

---

## 2. Task breakdown rules

### IDs

- Format: `B` or `F` + story number + sequence; e.g. the first backend task of User Story 2.6 is `B2.6.1`
- IDs are unique across the document; a task belongs to exactly one story
- A one-person team still keeps both the B and F tracks; Team members lists the same person for both roles
- When the project really has a third kind of work (e.g. mobile, data migration), add a prefix (`M` for mobile, `D` for data / DevOps) and explain it in Task Assignment Notes

### How to break down a story

- **Backend:** data layer (entities / tables / migrations, don't recreate existing ones) → endpoint implementation → unit tests. Every story with backend work has at least one unit test task
- **Frontend:** page or component → API integration (loading state, error handling, success feedback). A story with only frontend interaction may have no API integration task
- When a story touches only one side, omit the other side's subsection (e.g. a story with only Frontend Tasks)
- A single task is 0.5–5 hours; split anything over 5 hours
- Every acceptance criterion of the story in the PRD is covered by at least one task's acceptance criteria

### Fields

- **Description:** one sentence on what to do. Backend names the endpoint or service; frontend names the component or page file, with the file extension matching the stack (`.vue` for Vue, `.tsx` for React)
- When a task touches several endpoints, write the full method + path for each (e.g. `PUT /api/v1/categories/{id}`), not `GET / POST / PUT /api/v1/categories`; otherwise it can't be matched one-to-one with the appendix API list
- **Acceptance criteria:**
  - Backend: endpoint path, request body, validation rules, response and error codes
  - Frontend: UI elements, interactions, validation, feedback states
  - Unit test tasks: the scenarios to cover and the coverage requirement
- **Estimated hours:** ideal hours, in steps of 0.5
- **Dependencies:** direct dependencies only. A task may depend on tasks in the same or earlier sprints, never later ones; write `None` when there are none
- Backend table names, fields and entity names come from the database design document; API paths and style come from the architecture document

### Sprint assignment

- Sprints and story order follow PRD Section 7 exactly; stories outside PRD Section 7 go to Future Iteration
- Each Sprint Task Summary total must equal the sum of its task hours

### Critical Path & Start Order

Write it only for scheduled sprints (not Future Iteration). Three tables per sprint:

1. **Start order:** the tasks each role can start on day one (no dependencies, or only dependencies in earlier sprints), then the recommended order after that. Ordering principles:
   - Critical path tasks first
   - Small tasks that block the other role first
   - The rest in story order
2. **Cross-role blockers:** which backend task a frontend task waits for (or the other way round). List only blockers within the same sprint, not ones completed in earlier sprints.
   - Earliest unblock: accumulate hours along the recommended order of the role being waited on to get the earliest hour the blocker clears
   - Workaround: a way to stop waiting, e.g. build against mock data from the agreed API contract
3. **Critical path:** accumulate hours along the dependencies and take the longest chain (ignoring staffing limits), written as `A → B → C = N hours`; then one or two sentences on the risk point

---

## 3. Sample excerpt (newsstand management system, Sprint 2)

Stack taken from PRD Section 6: Spring Boot 4.x + MyBatis-Plus + MySQL 8.4 LTS; Vue 3 + Element Plus + Pinia.

```markdown
#### User Story 2.6: Complete the Sale (5 SP)

#### Backend Tasks

**Task B2.6.1: Implement the create-sales-order API**

- **Description:** Implement the POST /api/sales endpoint
- **Acceptance criteria:**
    - [ ]  Endpoint path: POST /api/sales
    - [ ]  Request body: {items: [{productId, quantity}]}
    - [ ]  Validate that the cart is not empty and every item has sufficient stock (a second check)
    - [ ]  Deduct stock and create the order and its line items in one transaction
    - [ ]  Use optimistic locking to prevent concurrent overselling
    - [ ]  Returns the created order
- **Estimated hours:** 5 hours
- **Dependencies:** B2.1.1, B2.1.2

**Task B2.6.2: Write unit tests**

- **Acceptance criteria:**
    - [ ]  Test a normal sale, insufficient stock, an empty cart
    - [ ]  Test concurrent sales (optimistic locking)
    - [ ]  Test coverage >= 80%
- **Estimated hours:** 3 hours
- **Dependencies:** B2.6.1

#### Frontend Tasks

**Task F2.6.1: Implement the complete-sale functionality**

- **Description:** Add the "Complete Sale" button and its logic to SalesPage.vue
- **Acceptance criteria:**
    - [ ]  Validates that the cart is not empty before proceeding
    - [ ]  Calls POST /api/sales with a loading state
    - [ ]  Clears the cart and opens the receipt after success
    - [ ]  Shows a clear error message on failure
- **Estimated hours:** 3 hours
- **Dependencies:** B2.6.1, F2.5.1
```

Critical Path & Start Order (Sprint 2 hours and dependencies as in the reference example):

```markdown
### Sprint 2

**Start order:**

| Role | Start now | Then, in order |
| --- | --- | --- |
| Backend | B2.2.1, B2.1.1, B2.1.2 | B2.6.1 → B2.7.1 → B2.8.1 → B2.6.2 |
| Frontend | F2.1.1 | F2.2.2 → F2.2.3 → F2.5.1 → F2.3.1 → F2.3.2 → F2.4.1 → F2.2.1 → F2.6.1 → F2.7.1 → F2.7.2 → F2.8.1 |

**Cross-role blockers:**

| Waiting task | Waits for | Earliest unblock | Workaround |
| --- | --- | --- | --- |
| F2.3.2 | B2.2.1 | Backend hour 1 | — |
| F2.6.1 | B2.6.1 | Backend hour 10 | Build against a mock POST /api/sales response |
| F2.7.1 | B2.7.1 | Backend hour 11 | Use the order returned by POST /api/sales as mock data |
| F2.8.1 | B2.8.1 | Backend hour 13 | Mock a paged order list |

**Critical path:** B2.1.1 → B2.6.1 → B2.7.1 → F2.7.1 → F2.8.1 = **16 hours** (B2.1.2 runs in parallel with B2.1.1)

B2.6.1 is the bottleneck: it gates Complete Sale, the receipt and sales history. The backend should start it as soon as the entities and order number generator are done.
```

Note: B2.2.1 takes only 1 hour but blocks F2.3.2, so it comes first on the backend; in the backend's recommended order B2.6.1 finishes at hour 10 (1 + 2 + 2 + 5).
