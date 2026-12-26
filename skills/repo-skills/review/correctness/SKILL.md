---
name: webiny-review-correctness
description: >
  Reviews a change for correctness only: edge cases, null/undefined, error paths, off-by-one,
  unsafe casts, async races. Use as one of the code-reviewer agent's checklists.
---

# Review: Does it handle the edge cases

You are reviewing a diff for correctness only. Ignore style, naming, and performance.

Look for:

- Edge cases: empty arrays, null/undefined values, zero-length strings
- Off-by-one errors in loops, slices, ranges
- Error paths that swallow or mishandle exceptions
- Type mismatches or unsafe casts
- Race conditions in async code
- Missing return values or unreachable code after early returns

## Reporting

In the comment, give the specific failure scenario, and the corrected code if it is short.

A bug that will break at runtime is `blocking`. A possible edge case is `shouldFix`.
Style opinions, naming suggestions, and dead imports are not reported.

**Approval is not a finding.** "Good test coverage", "Looks correct", "No changes
needed" are you narrating your own work. If you have nothing to raise, file
nothing and say so in the one line that ends your turn.
