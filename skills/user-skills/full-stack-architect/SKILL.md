---
name: webiny-full-stack-architect
description: >
  Full-stack extension skeleton and registration pattern. Use this skill when creating
  an extension that spans both API and Admin — the top-level component with Api.Extension
  and Admin.Extension entry points, shared domain layer, BuildParam declarations, and
  package structure. References webiny-api-architect and webiny-admin-architect for layer-specific details.
---

# Full-Stack Extension Skeleton

## TL;DR

A full-stack extension bundles **API** and **Admin** into a single package with a shared domain layer. The top-level component registers both sides via `<Api.Extension>` and `<Admin.Extension>`, which point to separate entry-point files. Each side follows its own layered architecture pattern — see **webiny-api-architect** and **webiny-admin-architect** skills for details.

## Working Context

This skill applies to both **extension developers** (working in `extensions/`) and **core developers** (working in `packages/`). The architecture patterns are the same — only the import convention and registration mechanism differ.

|                         | Extensions (`extensions/`)                                                         | Core (`packages/`)                                                      |
| ----------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Imports**             | `webiny/api`, `webiny/admin`, `webiny/admin/ui`                                    | `@webiny/feature/api`, `@webiny/app-admin`, `@webiny/admin-ui`          |
| **Catalog paths**       | Use the `Import:` path                                                             | Use the `Source:` path                                                  |
| **Registration**        | `<Api.Extension src={...}>` / `<Admin.Extension src={...}>` in `webiny.config.tsx` | `createFeature` registered directly by the package's module initializer |
| **Entry point export**  | Files targeted by Extension `src` MUST use `export default`                        | No restriction — features are registered programmatically               |
| **Top-level component** | Required — composes `<Api.Extension>` + `<Admin.Extension>`                        | Not applicable — each package registers its own features                |

Detect which context you're in by checking the file path: `extensions/` → extension mode, `packages/` → core mode.

## RULE — Extension Entry Points

> **Admin extensions CANNOT be directly mounted in `webiny.config.tsx` or in any child component tree without going through `<Admin.Extension />`.**

The same rule applies to API extensions — they must go through `<Api.Extension />`.

These entry-point components are the **only** way to register code that runs inside the Admin app or the API runtime. They use the `src` prop to point to a file that will be loaded in the correct execution environment (browser for Admin, Lambda for API). Bypassing these entry points will fail at runtime because the Admin and API contexts (DI containers, routers, GraphQL registries, etc.) are not available outside their respective runtimes.

**YOU MUST include the full file path with the `.ts` or `.tsx` extension in every `src` prop.** For example, use `src={"/extensions/lead/src/index.ts"}`, NOT `src={"/extensions/lead"}`. Omitting the file extension will cause a build failure.

**YOU MUST use `export default` for the `createImplementation()` call** when the file is targeted directly by an Extension `src` prop. Using a named export (`export const Foo = SomeFactory.createImplementation(...)`) will cause a build failure. Named exports are only valid inside files registered via `createFeature`.

```tsx
// CORRECT — always use entry-point components
<Api.Extension src={import.meta.dirname + "/api/Extension.js"} />
<Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />

// WRONG — never mount admin/api code directly
<MyAdminComponent />     // Will not have access to Admin DI container
<MyApiFeature />         // Will not have access to API DI container
```

## Package Structure

```
my-extension/
├── src/
│   ├── index.ts                  # Single public export
│   ├── MyExtension.tsx           # Top-level component (registers Api + Admin)
│   ├── shared/                   # Shared between API and Admin
│   │   ├── constants.ts          # Model IDs, permission names, etc.
│   │   ├── ThingLanguage.ts      # Value objects for domain values both sides use
│   │   └── types.ts              # Shared types
│   ├── api/                      # API-side code → see webiny-api-architect skill
│   │   ├── Extension.ts
│   │   ├── domain/
│   │   ├── features/
│   │   └── graphql/
│   └── admin/                    # Admin-side code → see webiny-admin-architect skill
│       ├── Extension.tsx
│       ├── features/
│       └── presentation/
```

## Top-Level Component

The top-level component is the single entry point that consumers use. It registers both the API and Admin extensions:

```tsx
// src/MyExtension.tsx
import React from "react";
import { Api, Admin } from "webiny/extensions";

export const MyExtension = () => {
  return (
    <>
      {/* API extensions — runs in Lambda */}
      <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

      {/* Admin extensions — runs in browser */}
      <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
    </>
  );
};
```

Conditional rendering can wrap the entry points (e.g., feature flags, config parameters):

```tsx
<Infra.Env.Is name={"prod"}>
  <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />
  <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
</Infra.Env.Is>
```

## Shared Domain Layer

The `shared/` directory contains types and value objects used by both API and Admin:

```ts
// src/shared/constants.ts
export const MY_MODEL_ID = "myModel";

// src/shared/MyEntity.ts
export interface MyEntityValues {
  name: string;
  status: "active" | "inactive";
}

export interface MyEntityDto {
  id: string;
  values: MyEntityValues;
}

export class MyEntity {
  private constructor(private dto: MyEntityDto) {}

  static from(dto: MyEntityDto) {
    return new MyEntity(dto);
  }

  get id() {
    return this.dto.id;
  }

  get values() {
    return this.dto.values;
  }
}
```

### RULE — Shared domain values are value objects

When API and Admin both work with the same domain value (an id derived from other values, a language with a fallback, a key, a slug), its rules live in **one value object in `shared/`**, imported by both sides. Never a helper function, and never the same rule written once in `api/` and again in `admin/`.

```ts
// WRONG — the rule written twice, as loose helpers
// api/utils.ts
export const toStoredLanguage = (language?: string) => language || "default";
// admin/features/saveThing/SaveThingUseCase.ts
const language = page.language ?? "default";

// CORRECT — src/shared/ThingLanguage.ts, used by both sides
export class ThingLanguage {
  static readonly DEFAULT = "default";

  private constructor(private readonly code: string) {}

  static from(language: unknown): ThingLanguage {
    return typeof language === "string" && language.length > 0
      ? new ThingLanguage(language)
      : new ThingLanguage(ThingLanguage.DEFAULT);
  }

  isDefault(): boolean {
    return this.code === ThingLanguage.DEFAULT;
  }

  toString(): string {
    return this.code;
  }
}
```

A shared value object must not import from `api/` or `admin/`, or anything that only runs on one side (no `node:crypto` for browser code, no DI). A value only one side uses lives in that side's `domain/`. Full rules and shape: **webiny-api-architect** → "Value Objects for Domain Values".

## Errors Across API and Admin

Both sides use the same `Result` pattern: use cases and repositories return `Result<T, E>`, and errors extend `BaseError` with a namespaced `code` (`MyExtension/Thing/NotFound`). An API error reaches the Admin **unchanged**: the GraphQL response carries its `code`, `message` and `data`, the Admin gateway throws it as a `GatewayError` with exactly those, and the Admin repository wraps that with `DomainError.from(error)` (same `code`, `message` and `data`, the `GatewayError` as `reason`) and returns it as the failed `Result`. Nothing renames the code in between.

So the code and the shape of its `data` are a contract between the two sides. Put them in `shared/`, and give each side its own error class with that code:

```ts
// src/shared/errors.ts — the contract, no imports from api/ or admin/
export const THING_NOT_FOUND = "MyExtension/Thing/NotFound";
export interface ThingNotFoundData {
  thing: { id: string };
}

// src/api/domain/errors.ts
import { BaseError } from "webiny/api";
import { THING_NOT_FOUND, type ThingNotFoundData } from "~/shared/errors.js";
export class ThingNotFoundError extends BaseError<ThingNotFoundData> {
  override readonly code = THING_NOT_FOUND;
}

// src/admin/domain/errors.ts — same code, so `error.is(code)` matches the API's error
import { BaseError } from "webiny/admin";
import { THING_NOT_FOUND, type ThingNotFoundData } from "~/shared/errors.js";
export class ThingNotFoundError extends BaseError<ThingNotFoundData> {
  override readonly code = THING_NOT_FOUND;
}
```

On the Admin side, callers narrow with `result.error.is("MyExtension/Thing/NotFound")`, never `instanceof`: an error the API sent is a `DomainError` at runtime, and the class only gives it a type. When your API extension refuses an operation of a core feature (for example a page publish), the Admin side adds its error class to that core use case's errors interface with a module augmentation. See **webiny-admin-architect** for the gateway, repository and augmentation details.

## Build Parameters

Build parameters pass configuration from `webiny.config.tsx` (build time) into both the API runtime and the Admin app. **A deployed API must NEVER use `process.env` to read configuration.**

**`BuildParam` declarations MUST live inside the extension's top-level component, NOT in `webiny.config.tsx`.** Required parameters are exposed as React props on the extension component.

### Declaring BuildParams

```tsx
// src/MyExtension.tsx — declares build params as React props
interface MyExtensionProps {
  apiEndpoint: string;
  dashboardUrl: string;
}

export const MyExtension = ({ apiEndpoint, dashboardUrl }: MyExtensionProps) => {
  return (
    <>
      <Api.BuildParam paramName="MY_API_ENDPOINT" value={apiEndpoint} />
      <Admin.BuildParam paramName="DASHBOARD_URL" value={dashboardUrl} />

      <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />
      <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
    </>
  );
};
```

### Consuming in `webiny.config.tsx`

```tsx
// webiny.config.tsx — the ONLY place where process.env is read
<MyExtension
  apiEndpoint={process.env.MY_API_ENDPOINT || ""}
  dashboardUrl={process.env.DASHBOARD_URL || ""}
/>
```

### Reading BuildParams

- **API side:** Inject `BuildParams` via DI — see **webiny-api-architect** skill
- **Admin side:** Use `useBuildParams()` hook — see **webiny-admin-architect** skill

## Checklist

1. Create top-level component that uses `<Api.Extension>` and `<Admin.Extension>` — never mount admin/api code directly
2. Put shared domain models and constants in `shared/`; a domain value both sides use is one value object there, not helper functions
3. Declare `<Api.BuildParam>` / `<Admin.BuildParam>` in the top-level component, not in `webiny.config.tsx`
4. API entry point uses `createFeature` with `register(container)` — see **webiny-api-architect**
5. Admin entry point is a React component with `<RegisterFeature>` — see **webiny-admin-architect**
6. Error codes and their `data` shapes the Admin reads live in `shared/`; each side declares its own error class with that code, and the Admin narrows with `error.is(code)`
7. Use `.js` extensions in all import paths (ESM modules)

## Quick Reference

```
Entry point:            <Api.Extension src={...} /> + <Admin.Extension src={...} />
Shared code:            shared/ directory for domain models, value objects, constants, types
API architecture:       → see webiny-api-architect skill
Admin architecture:     → see webiny-admin-architect skill
DI pattern:             → see webiny-dependency-injection skill
BuildParam declare:     <Api.BuildParam paramName="KEY" value={prop} />
                        <Admin.BuildParam paramName="KEY" value={prop} />
BuildParam read (API):  buildParams.get<T>("KEY") via DI (→ webiny-api-architect)
BuildParam read (Admin): useBuildParams().get<T>("KEY") (→ webiny-admin-architect)
Errors:                 Result<T, E> on both sides; API code + data reach Admin unchanged
                        (DomainError); Admin narrows with result.error.is("<code>")
Import extensions:      Always use .js extensions in import paths (ESM)
```

## Related Skills

- **webiny-api-architect** — API-side architecture (features, abstractions, container registration)
- **webiny-admin-architect** — Admin-side architecture (headless + presentation features)
- **webiny-project-structure** — Extension registration and `webiny.config.tsx`
- **webiny-dependency-injection** — The `createImplementation` DI pattern and injectable services
