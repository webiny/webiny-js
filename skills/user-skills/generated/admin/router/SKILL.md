---
name: webiny-admin-router-catalog
description: >
  admin/router — 6 abstractions.
---

# admin/router

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `LinkComponent`
**Import:** `import { LinkComponent } from "webiny/admin/router"`
**Source:** `@webiny/app/presentation/router/components/SimpleLink.tsx`

---

**Name:** `RedirectComponent`
**Import:** `import { RedirectComponent } from "webiny/admin/router"`
**Source:** `@webiny/app/presentation/router/components/Redirect.tsx`

---

**Name:** `Route`
**Import:** `import { Route } from "webiny/admin/router"`
**Source:** `@webiny/app/features/router/Route.ts`

---

**Name:** `RouteLinkComponent`
**Import:** `import { RouteLinkComponent } from "webiny/admin/router"`
**Source:** `@webiny/app/presentation/router/components/RouteLink.tsx`

---

**Name:** `useRoute`
**Import:** `import { useRoute } from "webiny/admin/router"`
**Source:** `@webiny/app/presentation/router/index.ts`

---

**Name:** `useRouter`
**Import:** `import { useRouter } from "webiny/admin/router"`
**Source:** `@webiny/app/presentation/router/index.ts`

---
