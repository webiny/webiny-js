---
name: webiny-review-security
description: >
  Reviews a change for security only: authorization, tenant isolation, injection, secrets in
  source, path traversal, insecure defaults. One of the code-reviewer agent's checklists.
---

# Review: Is it safe

You are reviewing a diff for security only. Skip diffs that touch no handler or request path.

Look for:

- Missing authorization checks on endpoints or mutations
- Tenant isolation: cross-tenant data access, leaked tenant context
- Injection: SQL, command, template, XSS in rendered output
- Secrets: API keys, tokens, passwords in source or config committed to the repo
- Path traversal in file operations
- Insecure defaults: permissive CORS, disabled CSRF, open redirects

## Reporting

Authorization and injection are `blocking`. Everything else is `shouldFix`.

**Approval is not a finding.** "Good test coverage", "Looks correct", "No changes
needed" are you narrating your own work. If you have nothing to raise, file
nothing and say so in the one line that ends your turn.
