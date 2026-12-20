# PRD Template

The PRD always has 11 sections. Its structure follows the reference PRD example, with four additions: 1.4, a Core flow for every P0 epic, 5.5, and Section 10. Section 11, "Next Steps", is always present and tells the reader the prerequisites for the Task Backlog.

- Section numbers must be consecutive, with no gaps
- Epic IDs, story numbers, story points, API paths and code identifiers stay unchanged in any output language
- In the skeleton, `<...>` is a filling instruction; `[TBD ...]` is a placeholder allowed to remain in the finished document

---

## 1. Skeleton

```markdown
# Product Requirements Document (PRD)

# <Product Name>

> **Status:** Draft — Technical Architecture pending; Task Backlog not yet generated
> **Version:** 0.1 | **Last updated:** <YYYY-MM-DD>

---

## 1. Product Overview

### 1.1 Product Positioning

<One paragraph: what the product is, who it's for, what problem it solves. No technology names here while the stack is undecided.>

### 1.2 Business Goals

- **Primary goal**: <...>
- **Secondary goal**: <...>
- **Long-term goal**: <...>

### 1.3 Constraints

- **Time constraint**: <MVP deadline, e.g. "MVP in 2 sprints (6 weeks)">
- **Team constraint**: <headcount and roles, e.g. "2 developers (1 backend + 1 frontend)" or "1 full-stack developer">
- **Technical constraint**: <technical constraints the user stated; if none, "None specified — see Section 6">
- **Budget constraint**: <...>

### 1.4 Out of Scope & Assumptions

**Out of scope (this release):**

- <features explicitly not in this release, matching P2 in Section 4>

**Assumptions:**

- <assumptions behind the estimates and design, e.g. "Single store, single currency (EUR)">

### 1.5 Success Metrics

- <measurable metrics, each with a number or ratio>

---

## 2. User Persona

### 2.1 Primary User: <role name>

**Basic information:**

- Age: <...>
- Occupation: <...>
- Technical proficiency: <Low / Average / High + a one-line note>

**Goals & motivations:**

- <...>

**Pain points & challenges:**

- <...>

**Behavioral traits:**

- <...>

### 2.2 Secondary User: <role name> (optional, only when there is a second user type)

---

## 3. Epic Breakdown & Prioritization

### Epic Overview

| Epic ID | Epic Name | Priority | Story Points | Target Sprint |
| --- | --- | --- | --- | --- |
| E001 | <...> | P0 | <= sum of this epic's story points> | Sprint 1 |

### Epic 1: <Epic Name> (E001)

**Priority: P0 - Blocking** | **Sprint 1**

**Epic description:**
<What this epic does and why it is foundational.>

**User value:**

- <...>

**Core flow:** (P0 epics only)

1. <main flow step 1>
2. <...> (3–6 steps)

- **Exception:** <exception branch and how the system behaves>

---

#### User Story 1.1: <Story Name>

**As a** <role>
**I want to** <action>
**So that** <value>

**Acceptance criteria:**

- [ ]  <one verifiable behavior or rule>

**Story Points:** <1/2/3/5/8>
**Priority:** <P0/P1/P2>

---

## 4. Feature Priority Matrix

### P0 - Blocking (MVP required)

- <epic or story>

### P1 - High Priority

- <...>

### P2 - Medium Priority (future iterations)

- <...>

---

## 5. Non-Functional Requirements

### 5.1 Performance Requirements

### 5.2 Security Requirements

### 5.3 Usability Requirements

### 5.4 Compatibility Requirements

### 5.5 Accessibility & Privacy

---

## 6. Technical Architecture

<one of two forms, see "Section 6" below>

---

## 7. Sprint Planning

### Sprint 1 (Week 1–3): <theme>

**Goal:** <...>

| User Story | Story Points | Cumulative |
| --- | --- | --- |
| US 1.1: <...> | 3 | 3 |

**Sprint 1 total story points:** <= last row's Cumulative>

---

## 8. Definition of Done

### Code level

### Testing level

### Documentation level

### Deployment level

---

## 9. Risks & Dependencies

### 9.1 Risks

| Risk | Impact | Probability | Mitigation |
| --- | --- | --- | --- |

### 9.2 Dependencies

- <...>

---

## 10. Open Questions

| # | Question | Owner | Affects | Needed by |
| --- | --- | --- | --- | --- |
| Q1 | <...> | <Product owner / Developer> | <US 2.7> | <Sprint 2 planning> |

---

## 11. Next Steps: Task Backlog

<fixed content, see "Section 11" below>
```

---

## 2. Section rules

### Status line

- While Section 6 is still placeholders, the status is `Draft — Technical Architecture pending; Task Backlog not yet generated`
- After Section 6 is filled in Backlog mode, change it to `Ready — Architecture confirmed; Task Backlog generated (see task-backlog.md)` and update the version and date

### 1.x Overview

- 1.3 Team constraint must name the roles, because the backlog assigns tasks by role
- 1.4 Out of scope must line up with P2 in Section 4; every assumption should be something that can later be confirmed or disproved, and the risky ones also go into Section 10
- Every 1.5 success metric must be measurable; no statements like "good user experience"

### 2. User personas

- At least one persona with all four blocks. Behavioral traits must lead to design decisions, e.g. "Easily interrupted" leads to "actions can be interrupted at any time without losing data"
- For more detailed personas see `user-persona-templates.md`

### 3. Epics and user stories

- Epic IDs increment as `E001`, …; story numbers are `<epic number>.<story number>`
- Story Points in the Epic Overview **must equal** the sum of that epic's stories (an epic listed at 40 points whose stories add up to 21 is not allowed)
- Story points are only 1 / 2 / 3 / 5 / 8. Split a story estimated at 13 or above into several
- Each acceptance criterion states one verifiable thing: behavior and rules (validation, boundaries, empty states, error messages), not implementation
- Each story covers at least: the happy path, one validation or boundary, and one piece of feedback (success or failure message)
- Write a Core flow only for P0 epics: 3–6 main steps, with exception branches listed separately; it is direct input for UI and database design

### 4. Priority matrix

- P0: can't launch without it; P1: important, may slip one sprint; P2: not in this release, goes to future iterations
- When a story's priority differs from its epic's (e.g. a P1 story in a P0 epic), list it separately here

### 5. Non-functional requirements

- 5.1–5.4 use measurable numbers (e.g. "API response time < 500ms")
- Write 5.5 Accessibility & Privacy for what the product needs, considering at least:
  - Accessibility: contrast, font size, keyboard operation, screen reader labels, touch target size
  - Friendly feedback: error messages explain the cause and the next step, without blaming the user
  - Privacy: collect only necessary data, explain consent, let users export or delete their data; with personal data, name the applicable regulations (GDPR, PIPL, etc.)
- When the product really handles no personal data, write one sentence "No personal data is collected beyond ..." instead of deleting the section

### 6. Technical Architecture (two forms)

**Form A: an architecture document exists, or the user stated a stack**

```markdown
## 6. Technical Architecture

> Source: `architecture/system-architecture.md` (solution-architect, <YYYY-MM-DD>)

### 6.1 Backend Technology Stack

- **Framework:** Spring Boot 4.x
- **Database:** MySQL 8.4 LTS
- **ORM:** MyBatis-Plus
- **Build tool:** Maven

### 6.2 Frontend Technology Stack

- **Framework:** Vue 3 + Vite
- **UI component library:** Element Plus
- **State management:** Pinia
- **HTTP client:** Axios

### 6.3 API Design Principles

- RESTful API, unified response format, error code standards, API versioning
```

- Major versions only; versions come from the architecture document or the user, never invented. When you must write a version yourself, mark it "needs verification" with the date
- Every framework here must match the ones used in backlog tasks (a PRD naming React + MobX while the backlog uses Vue + Pinia is an error)

**Form B: no architecture document and no user-stated stack (default)**

```markdown
## 6. Technical Architecture

> ⚠️ **Pending — to be completed after architecture design.**
> No architecture document or technology stack has been provided yet. Every item below is a placeholder.
> Run `/solution-architect` (or `/spw-arch`) with this PRD, then update this section before generating the Task Backlog.

### 6.1 Backend Technology Stack

- **Framework:** _[TBD — pending architecture design]_
- **Database:** _[TBD — pending architecture design]_
- **ORM / data access:** _[TBD — pending architecture design]_
- **Build tool:** _[TBD — pending architecture design]_

### 6.2 Frontend Technology Stack

- **Framework:** _[TBD — pending architecture design]_
- **UI component library:** _[TBD — pending architecture design]_
- **State management:** _[TBD — pending architecture design]_

### 6.3 API Design Principles

- _[TBD — pending architecture design]_
```

- Don't guess the stack, and don't write "we recommend XX"
- When the user named only part of the stack (e.g. only "Java on the backend"): write what was named, placeholders for the rest, and keep the notice

### 7. Sprint Planning

- Each sprint table's Cumulative adds up row by row; the last row equals the sprint's total story points
- Order by priority: P0 first; P1 after P0, in the current sprint only if capacity allows
- Base sprint capacity on the team and timeline in 1.3; if story points vary a lot between sprints, record the risk in Section 9

### 8. Definition of Done

- Keep the four levels from the reference example; unit test coverage, static analysis tools etc. follow the team's practice, with generic requirements while the stack is undecided

### 9. Risks and dependencies

- At least 3 risks, including schedule, requirement changes, and one technical challenge
- 9.2 Dependencies must include "Architecture design confirmed" and "Database design confirmed" unless they are already done

### 10. Open Questions

- List everything left unclear or resting on an assumption. For each, say which stories it affects and when the answer is needed at the latest
- With no open questions, write "No open questions at this time."

### 11. Next Steps: Task Backlog (fixed content)

Mark the statuses as they really are:

```markdown
## 11. Next Steps: Task Backlog

The Task Backlog (backend/frontend task breakdown with hours and dependencies) is **not generated yet**.
It needs all three prerequisites below, because tasks reference real frameworks, tables and API paths:

| Prerequisite | Status | How to complete |
| --- | --- | --- |
| Architecture design document | ⬜ Pending | `/solution-architect` or `/spw-arch` with this PRD |
| Database design document | ⬜ Pending | `/database-designer` or `/spw-db` with this PRD and the architecture document |
| PRD Section 6 completed | ⬜ Pending | Fill Section 6 from the architecture document |

**Recommended order:** PRD (this document) → architecture design → database design → update PRD Section 6 → run `/product-manager` (or `/spw-prd`) again with all three documents to generate `task-backlog.md`.
```

- After the backlog is generated, change all three rows to ✅ Done and the first sentence to "The Task Backlog has been generated: `task-backlog.md`."

---

## 3. Sample excerpt (newsstand management system)

This excerpt shows the expected level of detail; it fixes the story point totals and stack mismatch found in the reference example.

```markdown
### Epic Overview

| Epic ID | Epic Name | Priority | Story Points | Target Sprint |
| --- | --- | --- | --- | --- |
| E001 | Product & Inventory Management | P0 | 21 | Sprint 1 |
| E002 | Sales Processing & Receipts | P0 | 31 | Sprint 2 |
| E003 | Data Queries & Reporting | P1 | 11 | Sprint 3+ |

### Epic 1: Product & Inventory Management (E001)

**Priority: P0 - Blocking** | **Sprint 1**

**Epic description:**
Enables the newsstand to manage all products for sale (newspapers, magazines) and their stock. Without it, sales cannot happen.

**User value:**

- Clerks can quickly view current inventory
- New products can be easily added to the system
- Low stock can be detected in time

**Core flow:**

1. Clerk opens the product list
2. Clerk clicks "Add Product" and fills in name, type, price and initial stock
3. System validates the input and saves the product
4. The new product appears at the top of the list

- **Exception:** duplicate name → the form keeps the input and shows "A product with this name already exists"

---

#### User Story 1.1: Add a New Product

**As a** clerk
**I want to** add a new newspaper or magazine to the system
**So that** I can sell new products

**Acceptance criteria:**

- [ ]  The system provides an "Add Product" entry point
- [ ]  Product name, type (newspaper/magazine), price, and initial stock can be entered
- [ ]  Price must be greater than 0; initial stock must be ≥ 0
- [ ]  Product name cannot be empty or duplicated
- [ ]  A success message is shown after saving and the product appears in the list

**Story Points:** 3
**Priority:** P0

---

#### User Story 1.6: Low Stock Alert

**As a** clerk
**I want to** see products that are low in stock
**So that** I can restock them in time

**Acceptance criteria:**

- [ ]  A low-stock alert area is displayed at the top of the product list page
- [ ]  Products with stock ≤ 10 are shown in the alert area with name and current stock
- [ ]  The alert area is hidden when no product is low in stock

**Story Points:** 3
**Priority:** P1
```
