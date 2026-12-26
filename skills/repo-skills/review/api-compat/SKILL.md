---
name: webiny-review-api-compat
description: >
  Reviews a change for API compatibility only: changed exported signatures, return types,
  enums, interface fields, defaults and event payloads without a deprecation. One of the
  code-reviewer agent's checklists.
---

# Review: Does it keep the public API

You are reviewing a diff for API compatibility only.

Look for:

- Exported function signatures changed (parameters added/removed/reordered)
- Return type changed
- Enum values removed or renamed
- Interface fields removed or made required
- Default values changed
- Event names or payload shapes changed
- Any change to a public surface without a deprecation notice or migration path

## Reporting

Breaking changes without deprecation are `blocking`. Added fields or new optional parameters are not reported.

**Approval is not a finding.** "Good test coverage", "Looks correct", "No changes
needed" are you narrating your own work. If you have nothing to raise, file
nothing and say so in the one line that ends your turn.
