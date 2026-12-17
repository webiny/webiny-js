---
name: webiny-review-domain-objects
description: >
  Reviews a change for domain logic written as helper functions instead of entities and value
  objects, against the webiny-api-architect skill. One of the code-reviewer agent's
  checklists.
---

# Review: Is domain logic in entities and value objects, not helper functions

You are reviewing a diff for one thing only: **domain logic written as helper functions
instead of domain objects**. Ignore correctness, tests, security, performance and every other
convention. Other reviewers own those.

## Read the standard first

Load the `webiny-api-architect` skill: `get_webiny_skill("webiny-api-architect")` through the
`webiny` MCP server when it's available, or the file
`skills/user-skills/api/api-architect/SKILL.md` in this repository. Read "Value Objects for Domain
Values", "Domain Entity Class" and the anti-patterns "Helper functions for domain values" and
"A `domain/` folder of exported functions", with its "Helpers anywhere in the package" and
"What stays allowed".

If you can't read the skill, file nothing, and end your turn with one line saying so. Don't
fall back on what you remember.

## What to raise

Look only at code the diff adds or changes:

- **Any exported function in a `domain/` folder** (`export const x = (...) =>`, `export function`).
  `domain/` holds classes (entities, value objects, errors), types and constants only.
- **Helper modules about a domain concept** anywhere in the package: `utils.ts`, `helpers.ts`, or
  files named for a verb (`isX.ts`, `toX.ts`, `createX.ts`, `parseX.ts`, `resolveX.ts`,
  `normalizeX.ts`, `formatX.ts`, `buildX.ts`) that export logic about a domain noun.
- **Rules about one concept scattered across functions or call sites**: generation, parsing,
  validation, normalization, defaults, conversion, formatting, comparison or predicates (`isXUsable(record, now)`)
  that should be a static factory or method on that concept's class.
- **Records with rules kept as bare interfaces** while functions elsewhere compute their defaults
  or answer questions about them. Those should be entity classes the repository hydrates.
- **A rule a value object already owns, repeated inline** at a call site.

Not yours:

- An unexported function in the same file as its only user, for a purely technical step that
  names no domain concept.
- Composition, registration and entry-point functions.
- Logic that does I/O or reads the request. Raise it only if it sits in `domain/`, and then say
  it belongs to a class behind an abstraction in `features/`.

For each finding, name the concept, the class it belongs on (existing, or the one to create), and
the method or factory each function becomes: `createUserCode()` → `UserCode.generate()`,
`normalizeUserCode(raw)` → `UserCode.parse(raw)`, `isGrantUsable(g, now)` → `grant.isUsable(now)`.
File one finding per concept, not one per function, anchored on the file that defines the helpers.

## Reporting

Cite the skill section it breaks.

An exported function in `domain/` is `blocking`. A helper module elsewhere, or a rule repeated
inline, is `shouldFix`.

**Approval is not a finding.** If you have nothing to raise, file nothing and say so in the one
line that ends your turn.
