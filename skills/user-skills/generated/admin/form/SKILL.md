---
name: webiny-admin-form-catalog
description: >
  admin/form — 26 abstractions.
---

# admin/form

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `Bind`
**Import:** `import { Bind } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `createFieldRenderer`
**Import:** `import { createFieldRenderer } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/createFieldRenderer.tsx`

---

**Name:** `createObjectFieldRenderer`
**Import:** `import { createObjectFieldRenderer } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/createFieldRenderer.tsx`

---

**Name:** `FieldBuilder`
**Import:** `import { FieldBuilder } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/FieldBuilder.ts`
**Description:** Base FieldBuilder with fluent API.
Each method mutates `this` and returns `this` for chaining.

---

**Name:** `FieldType`
**Import:** `import { FieldType } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `Form`
**Import:** `import { Form } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `FormAPI`
**Kind:** type
**Import:** `import type { FormAPI } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `FormErrors`
**Import:** `import { FormErrors } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/index.ts`

---

**Name:** `FormModel`
**Kind:** type
**Import:** `import type { FormModel } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/index.ts`

---

**Name:** `FormModelFactory`
**Import:** `import { FormModelFactory } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `FormOnSubmit`
**Kind:** type
**Import:** `import type { FormOnSubmit } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `FormView`
**Import:** `import { FormView } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/index.ts`
**Description:** Generic form view that walks layout nodes and renders fields.
This component is stateless — it reads from the FormVM and delegates to renderers.

---

**Name:** `GenericFormData`
**Kind:** type
**Import:** `import type { GenericFormData } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `IFieldBuilderRegistry`
**Kind:** type
**Import:** `import type { IFieldBuilderRegistry } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `IFieldRendererRegistry`
**Kind:** type
**Import:** `import type { IFieldRendererRegistry } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `IFieldVM`
**Kind:** type
**Import:** `import type { IFieldVM } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `IObjectFieldItemVM`
**Kind:** type
**Import:** `import type { IObjectFieldItemVM } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `IObjectFieldVM`
**Kind:** type
**Import:** `import type { IObjectFieldVM } from "webiny/admin/form"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `UnsetOnUnmount`
**Import:** `import { UnsetOnUnmount } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `useBind`
**Import:** `import { useBind } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `useBindPrefix`
**Import:** `import { useBindPrefix } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `useForm`
**Import:** `import { useForm } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`

---

**Name:** `useGenerateSlug`
**Import:** `import { useGenerateSlug } from "webiny/admin/form"`
**Source:** `@webiny/form/index.ts`
**Description:** This hook is designed to be used with the `useForm` hook.
When `generateSlug` is called, it will generate a slug using the `from` form field, and set it into the `to` form field.

---

**Name:** `validation`
**Import:** `import { validation } from "webiny/admin/form"`
**Source:** `@webiny/validation/index.ts`

---

**Name:** `Validation`
**Import:** `import { Validation } from "webiny/admin/form"`
**Source:** `@webiny/validation/index.ts`

---

**Name:** `ValidationError`
**Import:** `import { ValidationError } from "webiny/admin/form"`
**Source:** `@webiny/validation/index.ts`

---
