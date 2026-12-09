---
name: webiny-admin-security-catalog
description: >
  admin/security — 24 abstractions.
---

# admin/security

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `AuthenticationContext`
**Import:** `import { AuthenticationContext } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/AuthenticationContext/index.ts`

---

**Name:** `AuthenticationErrorEventHandler`
**Import:** `import { AuthenticationErrorEventHandler } from "webiny/admin/security"`
**Source:** `@webiny/app/errors/abstractions.ts`

---

**Name:** `createHasPermission`
**Import:** `import { createHasPermission } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/permissions/index.ts`

---

**Name:** `createPermissionsAbstraction`
**Import:** `import { createPermissionsAbstraction } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/permissions/index.ts`

---

**Name:** `createPermissionSchema`
**Import:** `import { createPermissionSchema } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/permissions/index.ts`

---

**Name:** `createPermissionsFeature`
**Import:** `import { createPermissionsFeature } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/permissions/index.ts`

---

**Name:** `createUsePermissions`
**Import:** `import { createUsePermissions } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/permissions/index.ts`

---

**Name:** `HasPermissionComponent`
**Import:** `import { HasPermissionComponent } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/presentation/security/components/HasPermission.tsx`

---

**Name:** `IdentityContext`
**Import:** `import { IdentityContext } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/IdentityContext/index.ts`

---

**Name:** `IdentityNotAuthenticatedError`
**Import:** `import { IdentityNotAuthenticatedError } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogIn/index.ts`

---

**Name:** `IdentityNotAuthorizedError`
**Import:** `import { IdentityNotAuthorizedError } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogIn/index.ts`

---

**Name:** `ILogInErrors`
**Kind:** type
**Import:** `import type { ILogInErrors } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogIn/index.ts`

---

**Name:** `ILogOutErrors`
**Kind:** type
**Import:** `import type { ILogOutErrors } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogOut/index.ts`

---

**Name:** `LoginNoTenantAccess`
**Import:** `import { LoginNoTenantAccess } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/presentation/security/components/LoginNoTenantAccess.tsx`
**Description:** Shown after sign-in when the user can't access any tenant. It renders only the content:
each login screen puts it in its own layout.

---

**Name:** `LoginScreenComponent`
**Import:** `import { LoginScreenComponent } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/base/ui/LoginScreen.tsx`

---

**Name:** `LoginTenantPicker`
**Import:** `import { LoginTenantPicker } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/presentation/security/components/LoginTenantPicker.tsx`
**Description:** Shown after sign-in when the user can access several tenants. It renders only the content:
each login screen puts it in its own layout.

---

**Name:** `LoginTenantResolver`
**Import:** `import { LoginTenantResolver } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LoginTenantResolver/index.ts`
**Description:** Decide which tenant to log into when the user can't log into the current one.

---

**Name:** `LogInUseCase`
**Import:** `import { LogInUseCase } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogIn/index.ts`

---

**Name:** `LogOutUseCase`
**Import:** `import { LogOutUseCase } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogOut/index.ts`

---

**Name:** `NoPermissionsError`
**Import:** `import { NoPermissionsError } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogIn/index.ts`

---

**Name:** `Permissions`
**Kind:** type
**Import:** `import type { Permissions } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/permissions/types.ts`
**Description:** Canonical type for DI-resolved permissions.
Same underlying type as `UsePermissionsResult<S>`.

---

**Name:** `TenantSelectionFailedError`
**Import:** `import { TenantSelectionFailedError } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/features/security/LogIn/index.ts`

---

**Name:** `useAuthentication`
**Import:** `import { useAuthentication } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/presentation/security/hooks/useAuthentication.ts`

---

**Name:** `useIdentity`
**Import:** `import { useIdentity } from "webiny/admin/security"`
**Source:** `@webiny/app-admin/presentation/security/hooks/useIdentity.ts`

---
