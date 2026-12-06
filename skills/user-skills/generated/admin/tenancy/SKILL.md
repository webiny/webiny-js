---
name: webiny-admin-tenancy-catalog
description: >
  admin/tenancy — 16 abstractions.
---

# admin/tenancy

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `IDisableTenantErrors`
**Kind:** type
**Import:** `import type { IDisableTenantErrors } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/DisableTenant/abstractions.ts`

---

**Name:** `IEnableTenantErrors`
**Kind:** type
**Import:** `import type { IEnableTenantErrors } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/EnableTenant/abstractions.ts`

---

**Name:** `IsNotRootTenant`
**Import:** `import { IsNotRootTenant } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/IsRootTenant.tsx`

---

**Name:** `IsRootTenant`
**Import:** `import { IsRootTenant } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/IsRootTenant.tsx`

---

**Name:** `IsTenant`
**Import:** `import { IsTenant } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/IsRootTenant.tsx`

---

**Name:** `TenantContext`
**Import:** `import { TenantContext } from "webiny/admin/tenancy"`
**Source:** `@webiny/app-admin/features/tenancy/abstractions.ts`

---

**Name:** `TenantEntry`
**Kind:** type
**Import:** `import type { TenantEntry } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/types.ts`

---

**Name:** `TenantModelNotFoundError`
**Import:** `import { TenantModelNotFoundError } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/domain/errors.ts`

---

**Name:** `TenantNotAuthorizedError`
**Import:** `import { TenantNotAuthorizedError } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/domain/errors.ts`

---

**Name:** `TenantNotChildError`
**Import:** `import { TenantNotChildError } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/domain/errors.ts`

---

**Name:** `TenantNotFoundError`
**Import:** `import { TenantNotFoundError } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/domain/errors.ts`

---

**Name:** `TenantPersistenceError`
**Import:** `import { TenantPersistenceError } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/domain/errors.ts`

---

**Name:** `useCurrentTenant`
**Import:** `import { useCurrentTenant } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/CurrentTenant/useCurrentTenant.ts`

---

**Name:** `useDisableTenant`
**Import:** `import { useDisableTenant } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/DisableTenant/index.ts`

---

**Name:** `useEnableTenant`
**Import:** `import { useEnableTenant } from "webiny/admin/tenancy"`
**Source:** `@webiny/tenant-manager/admin/EnableTenant/index.ts`

---

**Name:** `useTenantContext`
**Import:** `import { useTenantContext } from "webiny/admin/tenancy"`
**Source:** `@webiny/app-admin/presentation/tenancy/useTenantContext.ts`

---
