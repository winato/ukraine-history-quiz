# User Persona Templates

PRD Section 2 uses this structure. The four block headings match the reference PRD example.

## Structure

```markdown
### 2.1 Primary User: <role name>

**Basic information:**

- Age: <age range>
- Occupation: <occupation / role>
- Technical proficiency: <Low / Average / High> (<one-line note, e.g. "familiar with cash register systems">)
- Usage context: <optional: where, on what device, how often>

**Goals & motivations:**

- <primary goal>
- <secondary goal>
- <underlying motivation, optional>

**Pain points & challenges:**

- <what falls short in the current approach>
- <core pain point>
- <emotional need, optional>

**Behavioral traits:**

- <habits that directly affect the design>
```

## Writing tips

- 3–5 bullets per block; describe concrete behavior, not vague adjectives
- Behavioral traits must lead to design decisions, for example:
  - "Easily interrupted" → any action can be interrupted without losing what was entered
  - "Afraid of making mistakes" → destructive actions need confirmation and offer undo
  - "Prefers large buttons and clear text" → goes into 5.3 Usability and 5.5 Accessibility
- With two or more user types, write a full persona only for the primary user; a secondary user (2.2) may list only goals and pain points
- Every pain point in a persona should have a matching story in Section 3

## Example: senior user

```markdown
### 2.1 Primary User: Senior Resident

**Basic information:**

- Age: 60–75
- Occupation: Retired
- Technical proficiency: Low (uses a smartphone mainly for messaging)
- Usage context: At home, on a phone, a few times a month

**Goals & motivations:**

- Complete basic tasks such as paying bills and shopping
- Stay in touch with their children
- Stay independent and avoid bothering family

**Pain points & challenges:**

- Small text, complex steps and jargon
- Afraid of making irreversible mistakes
- Cannot remember multi-step flows

**Behavioral traits:**

- Values simplicity over features
- Learns from family recommendations and community events
- Needs patient, step-by-step guidance
```

## Special-groups checklist

Check each item when writing personas and 5.5 Accessibility & Privacy; put the relevant ones into the document:

- [ ] Users with visual impairments
- [ ] Users with hearing impairments
- [ ] Users with limited motor function
- [ ] Users with cognitive impairments
- [ ] Users with low digital literacy
- [ ] Privacy-sensitive users
