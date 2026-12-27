---
name: webiny-api-tenancy-catalog
description: >
  API — Tenancy — 27 abstractions.
  Tenant lifecycle and installation event handlers and use cases.
---

# API — Tenancy

Tenant lifecycle and installation event handlers and use cases.

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. See `webiny-use-case-pattern` or `webiny-event-handler-pattern` skills for implementation patterns

## Abstractions

---

**Name:** `AppInstaller`
**Import:** `import { AppInstaller } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/InstallTenant/index.ts`
**Description:** Install an application on a tenant with rollback support.

---

**Name:** `createDefaultTenantStorageBackend`
**Import:** `import { createDefaultTenantStorageBackend } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantStorages/index.ts`
**Description:** The default storage's backend: every `RequestStorage` the root holds, registered in the scope.
That's what every composition registers for its own storage. Without a `type`, it is the backend
used when the deploy names none.

---

**Name:** `CreateTenantRepository`
**Import:** `import { CreateTenantRepository } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/CreateTenant/index.ts`
**Description:** Persist a newly created tenant.

---

**Name:** `CreateTenantUseCase`
**Import:** `import { CreateTenantUseCase } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/CreateTenant/index.ts`
**Description:** Create a new tenant. Its `parent` is the tenant that creates it (root when none is given), and
its `path` is the parent's path plus its id. Both are set here, once, and never change.

---

**Name:** `DeleteTenantRepository`
**Import:** `import { DeleteTenantRepository } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/DeleteTenant/index.ts`
**Description:** Persist tenant deletion.

---

**Name:** `DeleteTenantUseCase`
**Import:** `import { DeleteTenantUseCase } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/DeleteTenant/index.ts`
**Description:** Delete a tenant.

---

**Name:** `GetTenantByIdUseCase`
**Import:** `import { GetTenantByIdUseCase } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/GetTenantById/index.ts`
**Description:** Retrieve a tenant by its ID.

---

**Name:** `InstallTenantUseCase`
**Import:** `import { InstallTenantUseCase } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/InstallTenant/index.ts`
**Description:** Run all app installers for a tenant.

---

**Name:** `ListTenantsUseCase`
**Import:** `import { ListTenantsUseCase } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/ListTenants/index.ts`
**Description:** List tenants from the catalog. No `parent`: every tenant, at every level. With `parent`: its direct children, or with `descendants: true` every tenant below it.

---

**Name:** `ScopeTenant`
**Import:** `import { ScopeTenant } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/ScopeTenant/index.ts`
**Description:** The tenant this scope's storage reads and writes.

---

**Name:** `TenantAfterCreateEventHandler`
**Import:** `import { TenantAfterCreateEventHandler } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/CreateTenant/index.ts`
**Description:** Hook into tenant lifecycle after a tenant is created.

---

**Name:** `TenantAfterDeleteEventHandler`
**Import:** `import { TenantAfterDeleteEventHandler } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/DeleteTenant/index.ts`
**Description:** Hook into tenant lifecycle after a tenant is deleted.

---

**Name:** `TenantAfterUpdateEventHandler`
**Import:** `import { TenantAfterUpdateEventHandler } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/UpdateTenant/index.ts`
**Description:** Hook into tenant lifecycle after a tenant is updated.

---

**Name:** `TenantBeforeCreateEventHandler`
**Import:** `import { TenantBeforeCreateEventHandler } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/CreateTenant/index.ts`
**Description:** Hook into tenant lifecycle before a tenant is created.

---

**Name:** `TenantBeforeDeleteEventHandler`
**Import:** `import { TenantBeforeDeleteEventHandler } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/DeleteTenant/index.ts`
**Description:** Hook into tenant lifecycle before a tenant is deleted.

---

**Name:** `TenantBeforeUpdateEventHandler`
**Import:** `import { TenantBeforeUpdateEventHandler } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/UpdateTenant/index.ts`
**Description:** Hook into tenant lifecycle before a tenant is updated.

---

**Name:** `TenantContext`
**Import:** `import { TenantContext } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantContext/index.ts`
**Description:** The tenant of the current tenant scope. Its `withTenant()`, `withRootTenant()` and
`withEachTenant()` methods are deprecated: use `TenantScopes`.

---

**Name:** `TenantInstalledEventHandler`
**Import:** `import { TenantInstalledEventHandler } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/InstallTenant/index.ts`
**Description:** Hook into tenant lifecycle after a tenant is installed.

---

**Name:** `TenantPath`
**Import:** `import { TenantPath } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/shared/TenantPath.ts`
**Description:** A tenant's place in the hierarchy: its ancestors and itself, root first, joined with `/`.
Root is `root`, a tenant A created by root is `root/A`, and a tenant A1 created by A is
`root/A/A1`. A path is set once, when the tenant is created, and never changes, so nothing ever
moves a subtree and no other record has to be rewritten.

Use cases and storage pass `TenantPath` around; storage writes `toString()` into its column or
key, and reads a record back with `fromStored`.

---

**Name:** `TenantScope`
**Import:** `import { TenantScope } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantScopes/index.ts`
**Description:** A tenant's scope, given to a `TenantScopes` callback: resolve that tenant's services from it.

---

**Name:** `TenantScopes`
**Import:** `import { TenantScopes } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantScopes/index.ts`
**Description:** Run work in another tenant's scope (or the root tenant's, or each of several tenants'), resolving
that tenant's services from the scope. The one sanctioned place to resolve services by hand.

---

**Name:** `TenantStorageBackend`
**Import:** `import { TenantStorageBackend } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantStorages/index.ts`
**Description:** One storage's backend, registered in the root once per storage id: what a tenant scope on that storage registers before any feature (core, CMS, ACO, audit logs, websockets), on the connection the root holds for it.

---

**Name:** `TenantStorageNotConfiguredError`
**Import:** `import { TenantStorageNotConfiguredError } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantScopes/index.ts`
**Description:** A tenant scope was asked for on a storage the deploy doesn't declare: the tenant's
`settings.storage` names one that was removed, or a caller asked for one by mistake. Thrown before
anything connects to it.

---

**Name:** `TenantStorageNotRecordedError`
**Import:** `import { TenantStorageNotRecordedError } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantStorages/index.ts`
**Description:** A tenant's record names no storage, and the deploy has none that such tenants are known to be on.
Thrown before anything connects to a storage: running it on a guessed one could read and write
another database than the one its data is in.

---

**Name:** `TenantStorages`
**Import:** `import { TenantStorages } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/TenantStorages/index.ts`
**Description:** The storages the deploy declares: the default storage first, then every extra one, retired ones included. `getBackend(id)` returns `undefined` for a storage the deploy doesn't declare.

---

**Name:** `UpdateTenantRepository`
**Import:** `import { UpdateTenantRepository } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/UpdateTenant/index.ts`
**Description:** Persist tenant updates.

---

**Name:** `UpdateTenantUseCase`
**Import:** `import { UpdateTenantUseCase } from "webiny/api/tenancy"`
**Source:** `@webiny/api-core/features/tenancy/UpdateTenant/index.ts`
**Description:** Update an existing tenant.

---
