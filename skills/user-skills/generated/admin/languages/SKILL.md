---
name: webiny-admin-languages-catalog
description: >
  admin/languages — 2 abstractions.
---

# admin/languages

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `LanguageDto`
**Kind:** type
**Import:** `import type { LanguageDto } from "webiny/admin/languages"`
**Source:** `@webiny/languages/admin/features/listLanguages/index.ts`

---

**Name:** `useLanguages`
**Import:** `import { useLanguages } from "webiny/admin/languages"`
**Source:** `@webiny/languages/admin/presentation/hooks/useLanguages.tsx`

---
