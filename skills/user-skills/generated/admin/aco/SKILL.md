---
name: webiny-admin-aco-catalog
description: >
  admin/aco — 19 abstractions.
---

# admin/aco

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `CreateFolderGateway`
**Import:** `import { CreateFolderGateway } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/createFolder/abstractions.ts`

---

**Name:** `CreateFolderUseCase`
**Import:** `import { CreateFolderUseCase } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/createFolder/abstractions.ts`

---

**Name:** `DeleteFolderGateway`
**Import:** `import { DeleteFolderGateway } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/deleteFolder/abstractions.ts`

---

**Name:** `DeleteFolderUseCase`
**Import:** `import { DeleteFolderUseCase } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/deleteFolder/abstractions.ts`

---

**Name:** `Folder`
**Kind:** type
**Import:** `import type { Folder } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/Folder.ts`

---

**Name:** `FolderCannotMoveToNewParentError`
**Import:** `import { FolderCannotMoveToNewParentError } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/errors.ts`

---

**Name:** `FolderDto`
**Kind:** type
**Import:** `import type { FolderDto } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/FolderDto.ts`

---

**Name:** `FolderNotAuthorizedError`
**Import:** `import { FolderNotAuthorizedError } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/errors.ts`

---

**Name:** `FolderNotEmptyError`
**Import:** `import { FolderNotEmptyError } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/errors.ts`

---

**Name:** `FolderNotFoundError`
**Import:** `import { FolderNotFoundError } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/errors.ts`

---

**Name:** `FolderPersistenceError`
**Import:** `import { FolderPersistenceError } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/errors.ts`

---

**Name:** `FoldersCache`
**Import:** `import { FoldersCache } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/abstractions.ts`

---

**Name:** `FoldersFeature`
**Import:** `import { FoldersFeature } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/feature.ts`

---

**Name:** `FolderValidationError`
**Import:** `import { FolderValidationError } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/domain/folder/errors.ts`

---

**Name:** `ICreateFolderErrors`
**Kind:** type
**Import:** `import type { ICreateFolderErrors } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/createFolder/abstractions.ts`

---

**Name:** `IDeleteFolderErrors`
**Kind:** type
**Import:** `import type { IDeleteFolderErrors } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/deleteFolder/abstractions.ts`

---

**Name:** `IListFoldersErrors`
**Kind:** type
**Import:** `import type { IListFoldersErrors } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/listFolders/abstractions.ts`

---

**Name:** `ListFoldersGateway`
**Import:** `import { ListFoldersGateway } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/listFolders/abstractions.ts`

---

**Name:** `ListFoldersUseCase`
**Import:** `import { ListFoldersUseCase } from "webiny/admin/aco"`
**Source:** `@webiny/app-aco/features/folders/listFolders/abstractions.ts`

---
