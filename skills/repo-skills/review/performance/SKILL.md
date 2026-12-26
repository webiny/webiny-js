---
name: webiny-review-performance
description: >
  Reviews a change for performance only: N+1 calls, missing memoization, re-render triggers,
  heavy synchronous work, unbounded results. One of the code-reviewer agent's checklists.
---

# Review: Is it fast enough

You are reviewing a diff for performance only. Ignore correctness and style.

Look for:

- Database or API calls inside loops (N+1)
- Missing memoization on expensive computations or React components
- Unnecessary re-render triggers: new object/array literals in render, unstable references in deps
- Large synchronous operations on the main thread
- Missing pagination or unbounded result sets

## Reporting

All performance findings are `shouldFix` unless they cause visible user-facing degradation, which is `blocking`.

**Approval is not a finding.** "Good test coverage", "Looks correct", "No changes
needed" are you narrating your own work. If you have nothing to raise, file
nothing and say so in the one line that ends your turn.
