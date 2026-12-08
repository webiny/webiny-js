# Agent mistake-proofing audit: prompt

Give this prompt to an agent from the repo root. Save the result next to this file as `<yyyy-mm-dd>-results.md`. Run `bash ai-context/audits/agent-mistake-proofing/metrics.sh` and keep its JSON output with the results. Compare that output with the previous run's. The last section of each results file explains the numbers.

Run this periodically as the codebase evolves. Every recurring agent mistake is an opportunity to build something into the codebase that prevents it from happening again.

---

Study this entire codebase and determine how we can make it harder for AI agents to introduce mistakes.

1. Codebase architecture

Look for unclear module boundaries, weak type systems, duplicate implementations and legacy code that agents could mistake for the correct way to implement something.

2. Static analysis

Find opportunities to enforce architectural rules, dependency boundaries and coding conventions through automated checks.

3. Testing

Identify behaviors that lack coverage, tests that give false confidence and areas that would benefit from integration, property-based, differential or mutation testing.

4. Formal verification

Identify critical logic that could benefit from model checking, mathematical proofs or explicit contracts. Research tools like TLA+, Lean and Z3 where applicable.

5. Runtime correctness

Find assumptions we could enforce through assertions, invariants, deterministic simulation and runtime verification. Review how we detect failures in production.

6. Feedback loops

Audit CI, build reproducibility, sandboxing and test execution times. Find ways to shorten the time between an agent making a mistake and discovering it.

7. Agent instructions

Review our rules, skills and prompts. Determine which instructions could be enforced programmatically and which genuinely require model judgment. Design evals for the latter.

8. Historical failures

Study previous bugs, regressions and failed implementations. Determine which of the above techniques could have prevented them.

For every recommendation:

- Reference the relevant files
- Explain the problem it solves
- Recommend specific tools or techniques
- Estimate implementation effort
- Define how to verify the improvement

Finish with a prioritized implementation roadmap based on reliability, token efficiency and engineering effort.

Do not change any code until I've reviewed the findings.
