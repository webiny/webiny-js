---
name: webiny-admin-file-manager-catalog
description: >
  admin/file-manager — 14 abstractions.
---

# admin/file-manager

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `BatchUploadOptions`
**Kind:** type
**Import:** `import type { BatchUploadOptions } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/fileUploader/abstractions.ts`

---

**Name:** `FileUploader`
**Import:** `import { FileUploader } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/fileUploader/abstractions.ts`

---

**Name:** `FileUploaderViewModel`
**Kind:** type
**Import:** `import type { FileUploaderViewModel } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/fileUploader/abstractions.ts`

---

**Name:** `FmFile`
**Kind:** type
**Import:** `import type { FmFile } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/shared/types.ts`

---

**Name:** `FmTag`
**Kind:** type
**Import:** `import type { FmTag } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/shared/types.ts`

---

**Name:** `ListFilesGateway`
**Import:** `import { ListFilesGateway } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/listFiles/abstractions.ts`

---

**Name:** `ListFilesGatewayParams`
**Kind:** type
**Import:** `import type { ListFilesGatewayParams } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/listFiles/abstractions.ts`

---

**Name:** `ListFilesGatewayResult`
**Kind:** type
**Import:** `import type { ListFilesGatewayResult } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/listFiles/abstractions.ts`

---

**Name:** `ListTagsGateway`
**Import:** `import { ListTagsGateway } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/tags/abstractions.ts`

---

**Name:** `ListTagsGatewayParams`
**Kind:** type
**Import:** `import type { ListTagsGatewayParams } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/tags/abstractions.ts`

---

**Name:** `ListTagsGatewayResult`
**Kind:** type
**Import:** `import type { ListTagsGatewayResult } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/tags/abstractions.ts`

---

**Name:** `UpdateFileGateway`
**Import:** `import { UpdateFileGateway } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/updateFile/abstractions.ts`

---

**Name:** `UpdateFileGatewayParams`
**Kind:** type
**Import:** `import type { UpdateFileGatewayParams } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/updateFile/abstractions.ts`

---

**Name:** `UploadFileData`
**Kind:** type
**Import:** `import type { UploadFileData } from "webiny/admin/file-manager"`
**Source:** `@webiny/app-file-manager/features/fileUploader/abstractions.ts`

---
