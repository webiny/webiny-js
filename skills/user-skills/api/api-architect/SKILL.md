---
name: webiny-api-architect
description: >
  The hub skill for all API/backend architecture in Webiny. Covers architecture overview,
  Services vs UseCases, feature naming and organization, feature structure templates,
  DI decision tree, anti-patterns, createFeature, createAbstraction, container registration,
  domain errors, entity and value object patterns, naming conventions, scoping rules, and code conventions.
  Use this skill for ANY backend API work — it references sub-skills for deep implementation details.
---

# API Architecture Patterns

## TL;DR

API extensions use `createFeature` to register features into the DI container. Each feature is a vertical slice with abstractions, implementations, and a `feature.ts` registration file. The key abstractions are **Services** (multi-method, singleton) and **UseCases** (single-method orchestrators, transient). Repositories handle persistence via CMS. Features are named by **business capability**, files inside by **technical responsibility**.

## Working Context

This skill applies to both **extension developers** (working in `extensions/`) and **core developers** (working in `packages/`). The architecture patterns are identical — only imports and registration differ.

|                     | Extensions (`extensions/`)                                                                                                                       | Core (`packages/`)                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| **Imports**         | `webiny/api`, `webiny/api/cms/model`, etc.                                                                                                       | `@webiny/feature/api`, `@webiny/api-headless-cms/...`, etc. |
| **Catalog paths**   | Use the `Import:` path                                                                                                                           | Use the `Source:` path                                      |
| **Entry point**     | `export default createFeature(...)` in a file targeted by `<Api.Extension src={...}>`                                                            | `createFeature` registered by the package initializer       |
| **GraphQL schemas** | `export default GraphQLSchemaFactory.createImplementation(...)` — registered via `container.register()` inside the entry point's `createFeature` | Same pattern, but imported from `@webiny/handler-graphql`   |

Detect which context you're in by checking the file path: `extensions/` → extension mode, `packages/` → core mode.

## Architecture Overview

```
Extension (root) ── registers ──> Features + GraphQL Schemas + Models
    Feature ── registers ──> UseCase | Service | EventHandler + Repository
        UseCase ── depends on ──> Service | Repository (+ EventPublisher)
            Repository ── depends on ──> CMS Use Cases (GetModel, CreateEntry, etc.)
        Service ── depends on ──> external APIs, other Services
```

- **Extension**: Top-level entry point. Registers all features, GraphQL schemas, and CMS models.
- **Feature**: A vertical slice. Registers its use cases, services, repositories, and event handlers.
- **UseCase**: Single-method orchestrator (`execute()`). Coordinates services, repositories, and events. Transient scope.
- **Service**: Multi-method abstraction for external API calls or cohesive domain logic. Singleton scope.
- **Repository**: Persistence layer using CMS as storage. Singleton scope.
- **EventHandler**: Thin orchestrator reacting to domain events. Delegates to services/use cases.
- **GraphQL Schema**: Defines types, inputs, queries, and mutations. Resolvers delegate to use cases.
- **CMS Model**: Defines the data schema stored in headless CMS.

---

## Services vs UseCases

### Services

Multi-method abstractions for **external API calls** or **cohesive domain logic**. A service groups related operations that belong together.

```ts
// abstractions.ts
export interface ILingotekService {
  translate(documentId: string, targetLocale: string): Promise<Result<void, Error>>;
  getTranslationStatus(documentId: string): Promise<Result<TranslationStatus, Error>>;
  deleteProject(projectId: string): Promise<Result<void, Error>>;
}

export const LingotekService = createAbstraction<ILingotekService>("MyExt/LingotekService");

export namespace LingotekService {
  export type Interface = ILingotekService;
}
```

- Registered in **singleton scope** (`.inSingletonScope()`)
- Located in: `features/{serviceName}/` or `features/services/{serviceName}/`
- One service per external system or cohesive domain area
- **If async bootstrap is needed** (loading settings from CMS, fetching remote config): use the **ServiceProvider pattern** — a provider abstraction with `async getService()` that lazily initializes and caches the service. Consumers inject the provider, not the service directly. See the ServiceProvider section below.

### UseCases

Single-method orchestrators with an `execute()` method. They coordinate services, repositories, and events.

```ts
export interface ISyncProjectUseCase {
  execute(input: SyncProjectInput): Promise<Result<Project, SyncProjectError>>;
}
```

- Registered in **transient scope** (default)
- Located in: `features/{ActionEntity}/`
- One use case per business operation

### When to Create a UseCase

- GraphQL mutations need the same logic as event handlers
- Need to coordinate multiple services or repositories
- Business logic must be reusable across entry points (GraphQL, events, CLI)

### When NOT to Create a UseCase

- Simple event handler that calls one service method — inject the service directly
- Simple read queries — inject the service or repository directly into the GraphQL resolver
- Logic that only exists in one place and is unlikely to be reused

### ServiceProvider Pattern (Async Bootstrap)

When a service requires async initialization (loading CMS settings, fetching remote config, API tokens), use a **ServiceProvider** — a provider abstraction with `async getService()` that lazily creates and caches the service. Both the provider and the service are part of the same feature. The provider is the primary abstraction exported from the feature. The service itself is not registered in the DI container.

```ts
// abstractions.ts
export interface ILingotekServiceProvider {
  getService(): Promise<ILingotekService>;
}

export const LingotekServiceProvider = createAbstraction<ILingotekServiceProvider>(
  "MyExt/LingotekServiceProvider"
);

export namespace LingotekServiceProvider {
  export type Interface = ILingotekServiceProvider;
}
```

```ts
// LingotekServiceProvider.ts
class LingotekServiceProviderImpl implements ProviderAbstraction.Interface {
  private service: ILingotekService | undefined;

  constructor(private getSettings: GetSettingsUseCase.Interface) {}

  async getService(): Promise<ILingotekService> {
    if (!this.service) {
      const result = await this.getSettings.execute();
      const settings = result.isOk() ? result.value : defaultSettings;
      this.service = new LingotekService(settings);
    }
    return this.service;
  }
}
```

- Register the **provider** in singleton scope (it caches the service)
- The service itself is NOT registered in DI — it's created by the provider
- Consumers call `await provider.getService()` before using the service
- Use cases and handlers inject `LingotekServiceProvider`, not `LingotekService`

---

## Feature Naming Philosophy

Features use a **two-level naming convention**:

- **Feature directory** = business capability (what it does for the business)
- **Files inside** = technical responsibility (what each file handles)

This makes features **discoverable by what they DO**, and once inside a feature folder, you see the technical components clearly.

### Good

```
features/
├── syncToLingotek/                    ← business capability
│   ├── abstractions.ts
│   ├── SyncProjectUseCase.ts         ← technical responsibility
│   ├── EntryAfterCreateHandler.ts    ← technical responsibility (fine as filename!)
│   ├── EntryAfterUpdateHandler.ts
│   └── feature.ts
├── cleanupLingotekDocument/
│   ├── EntryBeforeDeleteHandler.ts
│   └── feature.ts
```

### Bad

```
features/
├── EntryAfterCreateHandler/          ← ❌ technical name as feature directory
├── DocumentBeforeDeleteHandler/      ← ❌ technical name as feature directory
```

### Rules

- Feature directories describe **business capability**: `syncToLingotek`, `cleanupOnDelete`, `notifySlack`
- Files inside describe **technical responsibility**: `EntryAfterCreateHandler.ts`, `SyncProjectUseCase.ts`
- Event handlers ARE features — they live in `features/`, never in a separate `handlers/` directory

---

## Feature Structure Templates

### Simple Event Handler Feature

When: handler calls a service or use case, no new abstractions needed.

```
features/cleanupOnDelete/
├── CleanupOnDeleteHandler.ts     # Implements an existing EventHandler abstraction
└── feature.ts                    # Registers the handler
```

### Complex Feature with UseCases

When: logic is reused by GraphQL + event handlers, or coordinates multiple services.

```
features/syncProjectToLingotek/
├── abstractions.ts               # UseCase + error types for this feature
├── CreateProjectUseCase.ts
├── UpdateProjectUseCase.ts
├── DeleteProjectUseCase.ts
├── EntryAfterCreateHandler.ts    # Thin handler → delegates to CreateProjectUseCase
├── EntryAfterUpdateHandler.ts    # Thin handler → delegates to UpdateProjectUseCase
├── EntryAfterDeleteHandler.ts    # Thin handler → delegates to DeleteProjectUseCase
└── feature.ts                    # Registers everything
```

### Service Feature

When: reusable multi-method service for an external API or domain area.

```
features/lingotekService/
├── abstractions.ts               # Service interface (multi-method)
├── LingotekService.ts            # Implementation
└── feature.ts                    # Registers in singleton scope
```

---

## DI Decision Tree

### What to inject based on what you're building

| You're building a... | It needs to...             | Inject                                     |
| -------------------- | -------------------------- | ------------------------------------------ |
| **Event Handler**    | Call external API          | Service                                    |
| **Event Handler**    | Orchestrate CMS + external | UseCase                                    |
| **Event Handler**    | Just log/validate          | Logger (or nothing)                        |
| **GraphQL Resolver** | Simple read                | Service or Repository directly             |
| **GraphQL Resolver** | Complex mutation           | UseCase                                    |
| **GraphQL Resolver** | Check permissions          | IdentityContext or Permissions abstraction |
| **UseCase**          | Call external API          | Service                                    |
| **UseCase**          | Persist/read data          | Repository                                 |
| **UseCase**          | Publish domain events      | EventPublisher                             |
| **UseCase**          | Check permissions          | IdentityContext or Permissions abstraction |
| **Repository**       | Access CMS                 | GetModelUseCase, CreateEntryUseCase, etc.  |

---

## Anti-Patterns

### ❌ Creating one abstraction per operation instead of a multi-method Service

```ts
// WRONG — separate abstractions for related operations
export const DeleteDocumentService = createAbstraction(...)
export const CreateDocumentService = createAbstraction(...)
export const UpdateDocumentService = createAbstraction(...)

// CORRECT — one multi-method Service
export interface IDocumentService {
  create(input: CreateInput): Promise<Result<Doc, Error>>;
  update(id: string, input: UpdateInput): Promise<Result<Doc, Error>>;
  delete(id: string): Promise<Result<void, Error>>;
}
export const DocumentService = createAbstraction<IDocumentService>("MyExt/DocumentService");
```

### ❌ Naming features by technical implementation

```
features/DocumentBeforeDeleteHandler/    ← WRONG: technical name
features/cleanupLingotekDocument/        ← CORRECT: business capability
```

### ❌ Assuming builders exist for factories

```ts
// WRONG — no builder pattern exists
builder.role({ ... }).permissions([...])

// CORRECT — factories return plain objects
async execute(): Promise<CodeRole[]> {
  return [{ name: "Admin", slug: "admin", description: "...", permissions: [...] }];
}
```

### ❌ Logic or scope switching in a GraphQL resolver

A resolver only routes the request to the right use case and maps its `Result` to a response. It never checks permissions, never switches tenant scope, never disables authorization, and never calls a repository. The same goes for a schema factory's `getSchemaKey()` and `execute()`: when they need data, they call a use case.

```ts
// WRONG — the resolver knows the mechanics
resolver: (tenantScopes: TenantScopes.Interface, identityContext: IdentityContext.Interface) => {
  return async ({ args }) => {
    return identityContext.withoutAuthorization(() =>
      tenantScopes.withRootTenant(scope =>
        scope.resolve(UpdateTenantRepository).execute(args.id, args.input)
      )
    );
  };
};

// CORRECT — the resolver routes to a use case, which owns the checks and the switch
resolver: (updateTenant: UpdateTenantUseCase.Interface) => {
  return async ({ args }) => {
    const result = await updateTenant.execute(args.id, args.input);
    return result.isFail() ? new ErrorResponse(result.error) : new Response(true);
  };
};
```

### ❌ A new abstraction for a simple mechanism

If existing abstractions already do the thing, use them. Don't wrap two calls in a new abstraction to give the combination a name: it hides the mechanism behind a name that sounds like a separate concept, and every reader has to open it to learn it's two calls.

```ts
// WRONG — a "RootTenantCms" abstraction whose whole job is two existing calls
run(cb) {
  return this.identityContext.withoutAuthorization(() => this.tenantScopes.withRootTenant(cb));
}

// CORRECT — the use case calls TenantScopes and IdentityContext itself, after its checks
```

A new abstraction has to earn its place: a domain concept, a point others will decorate or replace, or a contract with several implementations. Before adding one, consult the architect (the person directing the work): explain why it deserves to exist, what it does that the existing abstractions don't, and who besides your code will use it. Wait for the answer before building it.

### ❌ Separate handlers/ directory

```
api/handlers/MyHandler.ts               ← WRONG: handlers are features
features/myFeature/MyHandler.ts          ← CORRECT: handler lives inside its feature
```

### ❌ Using generic Error instead of domain-specific errors

```ts
// WRONG
throw new Error("Not found");

// CORRECT
return Result.fail(new EntityNotFoundError(id));
```

### ❌ Helper functions for domain values

```ts
// WRONG — the rules of one domain value scattered across helper functions and call sites
// domain/globalComponentEntryId.ts
export const createGlobalComponentEntryId = (name: string, language: string) => `wbgc-${hash(name, language)}`;
// utils/language.ts
export const normalizeLanguage = (language?: string | null) => language || "default";
export const isDefaultLanguage = (language?: string | null) => !language || language === "default";
// SomeUseCase.ts
const language = input.language || "default"; // the rule, copied again

// CORRECT — one value object owns the value and its rules
const language = GlobalComponentLanguage.from(input.language);
const entryId = GlobalComponentEntryId.from(input.name, language.toString());
if (language.isDefault()) { ... }
```

See [Value Objects for Domain Values](#value-objects-for-domain-values).

### ❌ A `domain/` folder of exported functions

`domain/` is not a home for helpers that happen to be about the domain. A file there that exports functions (`createGrant.ts`, `isExpired.ts`, `scope.ts` exporting `resolveScope`, `userCode.ts` exporting `createUserCode`/`normalizeUserCode`/`formatUserCode`) is the same anti-pattern under a nicer folder name.

```ts
// WRONG — domain/createGrant.ts: generation, defaults and a predicate as loose functions
export const createGrant = (params: CreateGrantParams): Grant => ({ id: createRecordId(), status: "active", ... });
export const isGrantUsable = (grant: Grant | null, now: number): grant is Grant => !!grant && grant.status === "active" && grant.expiresAt > now;

// CORRECT — domain/Grant.ts: the entity owns its defaults and answers its own questions
export class Grant {
  private constructor(private readonly dto: GrantDto) {}

  static create(params: CreateGrantParams): Grant { ... }   // defaults: id, status, timestamps
  static fromStored(dto: GrantDto): Grant { ... }           // what the repository hydrates

  isUsable(now: number): boolean {
    return this.dto.status === "active" && this.dto.expiresAt > now;
  }
}
```

The same holds for every kind of helper: generation (`createX()` → `X.generate()`), parsing and validation (`parseX(raw)` / `resolveX(raw)` → `X.parse(raw)` returning `Result`), conversion and formatting (`formatX(x)` / `toX(y)` → `x.toDisplay()` / `X.from(y)`), and predicates (`isX(value)` → `value.isX()`). Logic that does I/O or reads the request is not domain at all: it belongs to a class behind an abstraction in `features/`.

#### Helpers anywhere in the package

Moving the helpers out of `domain/` doesn't fix them. A `utils.ts`, a `helpers.ts`, or a file named after a verb (`isX.ts`, `toX.ts`, `createX.ts`, `parseX.ts`, `resolveX.ts`) that exports logic about a domain concept is the same smell: give the concept a class instead.

| Helper                                      | Instead                                                        |
| ------------------------------------------- | -------------------------------------------------------------- |
| `createGrant(params)`, `createRecordId()`   | `Grant.create(params)`, `RecordId.generate()`                  |
| `isGrantUsable(grant, now)`, `isExpired(…)` | `grant.isUsable(now)`, `expiry.hasPassed(now)`                 |
| `resolveScope(raw)`, `parseFormBody(body)`  | `Scope.parse(raw)`, `FormBody.parse(body)`, returning `Result` |
| `verifyS256(verifier, challenge)`           | `PkceChallenge.from(challenge).verify(verifier)`               |
| `identityEmail(profileEmail)`               | `IdentityEmail.fromProfile(profileEmail)`                      |
| `buildRedirectUrl(uri, params)`             | `RedirectUri.from(uri).withResponse(params)`                   |

Logic that does I/O or reads the request (`issuerFromRequest(headers)`, `inRootTenant(scopes, cb)`, `saveGrant(root, grant)`) isn't domain at all: it belongs to a class behind an abstraction in `features/`, or to the repository that already owns the records.

#### What stays allowed

- An unexported function in the same file as its only user, for a purely technical step that names no domain concept, such as turning an unknown error into a message.
- Composition steps, registration functions and entry points.

If the function's name contains a domain noun (grant, scope, token, code, key, email, redirect), or something outside its file calls it, it is a method on that noun's class.

### ❌ Not filtering event handlers by model/entity type

```ts
// WRONG — fires for ALL models
async handle(event) {
  await this.service.doWork(event.payload.entry);
}

// CORRECT — filter by your model
async handle(event) {
  if (event.payload.model.modelId !== MY_MODEL_ID) return;
  await this.service.doWork(event.payload.entry);
}
```

---

## API Directory Structure

```
api/
├── Extension.ts              # API entry point (createFeature, registers everything)
├── domain/
│   ├── errors.ts             # Domain-specific errors (extend BaseError)
│   ├── EntityId.ts           # Value object for entity IDs (one file per value object)
│   ├── EntityLanguage.ts     # Value object for any other domain value with rules
│   ├── EntityModel.ts        # CMS model definition (ModelFactory)
│   └── EntityModelExtension.ts  # Abstraction for extending the model
├── features/
│   ├── createEntity/         # Feature: business capability
│   │   ├── abstractions.ts   # UseCase + Repository abstractions + error types
│   │   ├── feature.ts        # DI registration
│   │   ├── CreateEntityUseCase.ts
│   │   └── CreateEntityRepository.ts
│   ├── lingotekService/      # Service feature
│   │   ├── abstractions.ts
│   │   ├── LingotekService.ts
│   │   └── feature.ts
│   └── syncToLingotek/       # Event handler feature
│       ├── EntryAfterCreateHandler.ts
│       └── feature.ts
└── graphql/
    ├── CreateEntitySchema.ts
    └── GetEntitySchema.ts
```

## API Extension Entry Point

```ts
// src/api/Extension.ts
import { createFeature } from "webiny/api";
import EntityModel from "./domain/EntityModel.js";
import CreateEntitySchema from "./graphql/CreateEntitySchema.js";
import { CreateEntityFeature } from "./features/createEntity/feature.js";
import { LingotekServiceFeature } from "./features/lingotekService/feature.js";
import { SyncToLingotekFeature } from "./features/syncToLingotek/feature.js";

export const Extension = createFeature({
  name: "MyExtension",
  register(container) {
    // CMS model (register first)
    container.register(EntityModel);

    // GraphQL schemas
    container.register(CreateEntitySchema);

    // Features (use Feature.register, NOT container.register)
    CreateEntityFeature.register(container);
    LingotekServiceFeature.register(container);
    SyncToLingotekFeature.register(container);
  }
});
```

**Rules:**

- Register the CMS model first.
- Register GraphQL schemas with `container.register()`.
- Register features with `Feature.register(container)` (not `container.register(Feature)`).

## Abstractions

Every piece of business logic starts with a typed abstraction token:

```ts
// src/api/features/createEntity/abstractions.ts
import { createAbstraction, Result } from "webiny/api";
import type { MyEntity } from "~/shared/MyEntity.js";

export interface ICreateEntityInput {
  name: string;
}

export interface ICreateEntityUseCase {
  execute(input: ICreateEntityInput): Promise<Result<MyEntity, Error>>;
}

export const CreateEntityUseCase = createAbstraction<ICreateEntityUseCase>(
  "MyExtension/CreateEntityUseCase"
);

// Namespace re-exports all related types for convenient access
export namespace CreateEntityUseCase {
  export type Interface = ICreateEntityUseCase;
  export type Input = ICreateEntityInput;
}
```

## Feature Registration

```ts
// src/api/features/createEntity/feature.ts
import { createFeature } from "webiny/api";
import CreateEntityUseCase from "./CreateEntityUseCase.js";
import CreateEntityRepository from "./CreateEntityRepository.js";

export const CreateEntityFeature = createFeature({
  name: "CreateEntity",
  register(container) {
    container.register(CreateEntityUseCase); // transient (default)
    container.register(CreateEntityRepository).inSingletonScope(); // singleton
  }
});
```

## Container Registration Methods

| Method                                                   | When to Use                                                       |
| -------------------------------------------------------- | ----------------------------------------------------------------- |
| `container.register(Implementation)`                     | Register a class (created via `Abstraction.createImplementation`) |
| `container.registerInstance(abstraction, instance)`      | Register a plain object that satisfies the interface              |
| `container.registerFactory(abstraction, () => instance)` | Register a lazy factory                                           |
| `container.registerDecorator(Decorator)`                 | Register a decorator (wraps existing implementation)              |

## Reading API BuildParams

A deployed API must **NEVER** use `process.env` to read configuration. All configuration flows through `BuildParams` via DI:

```ts
import { BuildParams } from "webiny/api";

class MyServiceImpl implements MyService.Interface {
  constructor(private buildParams: BuildParams.Interface) {}

  doSomething() {
    // buildParams.get() returns T | null — always handle null
    const endpoint = this.buildParams.get<string>("MY_API_ENDPOINT");
    if (!endpoint) {
      throw new Error("MY_API_ENDPOINT build param is not configured.");
    }
  }
}

export default MyService.createImplementation({
  implementation: MyServiceImpl,
  dependencies: [BuildParams]
});
```

> **Note:** BuildParam _declarations_ (`<Api.BuildParam>`) live in the top-level extension component — see the **webiny-full-stack-architect** skill.

---

## Domain Errors

Every feature defines domain-specific errors extending `BaseError`:

```ts
// domain/errors.ts
import { BaseError } from "webiny/api";

export class EntityNotFoundError extends BaseError {
  override readonly code = "MyExt/Entity/NotFound" as const;

  constructor(id: string) {
    super({ message: `Entity with id "${id}" was not found!` });
  }
}

export class EntityPersistenceError extends BaseError<{ error: Error }> {
  override readonly code = "MyExt/Entity/PersistenceError" as const;

  constructor(error: Error) {
    super({ message: error.message, data: { error } });
  }
}
```

**Rules:**

- Extend `BaseError` from `webiny/api`
- Use `override readonly code` with a three-part `App/Entity/Error` string (`"MyExt/Entity/NotFound"`): your app's namespace, what the error is about, and what went wrong
- Use `as const` on the code for type narrowing
- If passing `data`, define a type and pass it as generic: `BaseError<TDataType>`

### Typed Error Unions in Abstractions

Define error interfaces and union types so consumers know exactly which errors can occur:

```ts
// features/createEntity/abstractions.ts
export interface ICreateEntityErrors {
  persistence: EntityPersistenceError;
  notFound: EntityModelNotFoundError;
  notAuthorized: NotAuthorizedError;
}

type CreateEntityError = ICreateEntityErrors[keyof ICreateEntityErrors];

export interface ICreateEntityUseCase {
  execute(input: CreateEntityInput): Promise<Result<Entity, CreateEntityError>>;
}

export namespace CreateEntityUseCase {
  export type Interface = ICreateEntityUseCase;
  export type Input = CreateEntityInput;
  export type Error = CreateEntityError;
  export type Return = Promise<Result<Entity, CreateEntityError>>;
}
```

- Use case errors are a **superset** of repository errors (use case adds authorization, validation, etc.)
- Export `Error` and `Return` types in the namespace for consumers

---

## Entity / Value Object Patterns

### Value Objects for Domain Values

**RULE:** any domain value that has rules — how it's derived, normalised, defaulted, validated or compared — is a **value object**: a class in `domain/`, named after the domain concept. Never a loose helper function (`createXyzId()`, `normalizeXyz()`, `isDefaultXyz()`), a `utils/` module, or a rule repeated inline at call sites (`language || "default"`).

Typical domain values: entry ids derived from other values, language codes with a fallback, keys and slugs, paths, names with format rules, documents with invariants (e.g. "exactly one main content element").

A plain string with no rules (a title, a description) stays a string — don't wrap it.

**Shape:**

- **Private constructor** — instances only come from named static factories.
- **Static factories** named after the source of the value: `from(...)` for input, `fromStored(...)` when stored data needs different handling (legacy shapes, missing values), `create()` / `createDefault()` for new values.
- **Named constants** as `static readonly` members, not module-level magic strings.
- **Query methods** for every question callers ask: `isDefault()`, `equals(other)`, `matches(raw)`. Callers never compare raw values themselves.
- **`toString()`** (or readonly fields for compound values) to hand the raw value to persistence, GraphQL and events.
- **Immutable** — a change returns a new instance (`withX(...)`).
- **No dependencies** — no DI, no I/O. It may call library code internally (hashing, `crypto`, `EntryId`); it never delegates its own rules to helper functions in other files.

```ts
// domain/EntityLanguage.ts
/**
 * The language an entity is stored in: the language code it was created in, or `"default"` without one.
 */
export class EntityLanguage {
  static readonly DEFAULT = "default";

  private constructor(private readonly code: string) {}

  static from(language: unknown): EntityLanguage {
    return typeof language === "string" && language.length > 0
      ? new EntityLanguage(language)
      : new EntityLanguage(EntityLanguage.DEFAULT);
  }

  isDefault(): boolean {
    return this.code === EntityLanguage.DEFAULT;
  }

  equals(other: EntityLanguage): boolean {
    return other.code === this.code;
  }

  toString(): string {
    return this.code;
  }
}
```

**Where they're used:**

- Create the value object at the boundary — in the use case from its input, in the mapper from the stored entry — and pass it through domain logic.
- Turn it back into a raw value with `toString()` only at the edge: the repository's storage call, a GraphQL response, an event payload.
- Abstractions may keep raw types in their public `Input` (so external callers and replaced repositories stay simple), but the use case converts them to value objects before doing anything with them.
- If a raw value can be invalid, the value object owns the check (e.g. `validate()` or `isValid()`); the use case turns a failure into a domain error and returns `Result.fail(...)`.
- When a value is needed by both API and Admin, the value object lives in `shared/` (see **webiny-full-stack-architect**) — never two copies of the rule.

### Entity ID Value Object

```ts
// domain/EntityId.ts
import { EntryId } from "webiny/api/cms/entry";

export class EntityId {
  private constructor(private readonly id: string) {}

  static create(): EntityId {
    return new EntityId(EntryId.create().id);
  }

  static from(id: string): EntityId {
    return new EntityId(EntryId.from(id).id); // Ensure clean id without revision suffix
  }

  equals(other: EntityId): boolean {
    return other.id === this.id;
  }

  toString(): string {
    return this.id;
  }
}
```

An id **derived from other values** (so the same inputs always give the same entry, and two concurrent first saves can't create two records) is a value object too:

```ts
// domain/EntitySettingsEntryId.ts
// Core packages use `createCacheKey` from `@webiny/utils` (as `ScheduledActionId` in api-scheduler does).
// Extensions don't have it: hash with `createHash` from `node:crypto` instead.
import { createCacheKey } from "@webiny/utils";

export class EntitySettingsEntryId {
  private constructor(private readonly id: string) {}

  static from(name: string, language: EntityLanguage): EntitySettingsEntryId {
    return new EntitySettingsEntryId(
      `settings-${createCacheKey([name, language.toString()]).slice(-24)}`
    );
  }

  toString(): string {
    return this.id;
  }
}
```

### Domain Entity Class

A record with rules of its own (defaults on creation, a validity check, state transitions) is an entity class, not an interface plus helper functions. Repositories hydrate it (`Entity.fromStored(dto)`) and persist it (`entity.toDto()`); use cases ask it questions (`grant.isUsable(now)`) instead of passing it to a function.

```ts
// shared/Entity.ts
export interface EntityDto {
  id: string;
  values: EntityValues;
}

export class Entity {
  private constructor(private dto: EntityDto) {}

  static from(dto: EntityDto) {
    return new Entity(dto);
  }

  get id() {
    return this.dto.id;
  }
  get values() {
    return this.dto.values;
  }
}
```

---

## Public Exports (`index.ts`)

Each feature folder exports **only abstractions** — never features, events, or implementations:

```ts
// features/disableEntity/index.ts
export {
  DisableEntityUseCase,
  EntityBeforeDisableEventHandler,
  EntityAfterDisableEventHandler
} from "./abstractions.js";
```

**Rules:**

- Use `export { }` syntax, NOT `export *`
- Do NOT export `feature.ts`, `events.ts`, or implementation files

---

## Scoping Rules

| Layer          | Scope                 | Rationale                         |
| -------------- | --------------------- | --------------------------------- |
| UseCase        | Transient (default)   | Fresh per invocation              |
| Service        | `.inSingletonScope()` | Stateful or expensive to create   |
| Repository     | `.inSingletonScope()` | One cache instance                |
| Gateway        | `.inSingletonScope()` | Stateless but expensive to create |
| EventHandler   | Transient (default)   | Fresh per event                   |
| CMS Model      | Register normally     | Registered once at boot           |
| GraphQL Schema | Register normally     | Registered once at boot           |

Singletons are per tenant scope, not per process: each tenant's scope gets its own instance, so a repository's cache never mixes tenants.

### Tenants, storages and the catalog

- **A tenant scope runs on one storage**: the one the tenant's core `settings.storage` names. Root is always on the deploy's default storage, which `TenantStorages.getDefault()` returns; never compare an id to find it. Your repositories and gateways don't choose a database: storage features register in the scope, so whatever you resolve there already talks to that tenant's storage.
- **Process-wide state must be keyed by storage**, not by table name alone. Two tenants on two Postgres databases share a process; a static cache keyed only by `tableName` would mix their rows.
- **Root is the catalog.** Every tenant's core record (with `parent`, `path`, `settings.storage`), the global key-value store, every Tenant Manager entry and every tenant's open websocket connections are root's data. For the current tenant's connections, use `WebsocketsListConnectionsUseCase` (`webiny/api`). Reach your own root-owned data with `TenantScopes.withRootTenant`. The switch belongs in the use case, after its permission checks: authorize in the caller's own scope first, then call root inside `IdentityContext.withoutAuthorization` and resolve a plain repository from root's scope. The consumer (a resolver, another use case) never learns about the mechanics.
- **The hierarchy lives in core.** A tenant's `parent` is the tenant that created it, and its `path` is its ancestors and itself, root first (`root/A/A1`). Both are set once, at creation, and never change. `ListTenantsUseCase` (`webiny/api/tenancy`) lists every tenant (no params), a tenant's direct children (`{ parent }`) or all its descendants (`{ parent, descendants: true }`). To check whether X is above Y, compare paths with `TenantPath` (`y.isDescendantOf(x)`): no query needed. New tenant ids may not contain `/` or `#`.
- **Install order.** A tenant's storage is copied into core `settings.storage` before any `AppInstaller` runs, and the new scope's `TenantStorageReadiness` is checked first, so your installer always seeds the tenant's own storage.

---

## Naming Conventions

| Artifact     | Pattern                                       | Example                           |
| ------------ | --------------------------------------------- | --------------------------------- |
| Feature dir  | `{businessCapability}` (camelCase)            | `syncToLingotek`, `createEntity`  |
| UseCase      | `{Action}{Entity}UseCase`                     | `CreateTenantUseCase`             |
| Service      | `{Domain}Service`                             | `LingotekService`                 |
| Repository   | `{Action}{Entity}Repository`                  | `CreateTenantRepository`          |
| Event        | `{Entity}{Before\|After}{Action}Event`        | `TenantBeforeDisableEvent`        |
| Handler      | `{Entity}{Before\|After}{Action}EventHandler` | `TenantBeforeDisableEventHandler` |
| Decorator    | `{Action}{Entity}With{Concern}`               | `GetEntityByIdWithAuthorization`  |
| Mapper       | `EntryTo{Entity}Mapper`                       | `EntryToFolderMapper`             |
| Error        | `{Entity}{Problem}Error`                      | `EntityNotFoundError`             |
| Value object | `{Entity}{Concept}` in `domain/{Name}.ts`     | `GlobalComponentLanguage`         |

---

## Code Conventions

- Use `createAbstraction` from `webiny/api` — never `new Abstraction()`
- All implementations use `createImplementation` with a `dependencies` array matching constructor order
- Implementation classes are **not exported** — only the `createImplementation` result (as `default`)
- One class per file. One named import per line.
- Use `.js` extensions in all relative imports (ESM)
- Use `~` alias for package-internal absolute imports
- All operations return `Result<T, E>`. Check `result.isFail()` before `result.value`
- Never return `null` — use domain-specific NotFoundError
- Wrap infrastructure errors in domain errors
- Domain values with rules are value objects in `domain/` — never helper functions or inline rules
- `domain/` exports classes, types and constants only — never functions

## Checklist

When building a new API feature:

- [ ] Domain errors defined extending `BaseError` with `override readonly code`
- [ ] Every domain value with rules (derived id, language, key, slug, document invariants) is a value object in `domain/`, with no helper functions or `utils/` modules for it
- [ ] No file in `domain/` exports a function; generation, parsing, defaults, conversion and predicates are methods or static factories on an entity or value object
- [ ] Abstractions define error interfaces, union types, and namespaces with `Interface` + `Error`
- [ ] UseCase implements abstraction `.Interface`, uses `createImplementation`
- [ ] Repository implements abstraction `.Interface`, uses CMS use cases, wraps errors
- [ ] Feature registers use case (transient) and repository (singleton)
- [ ] Decorators registered with `container.registerDecorator()`, decoratee is last constructor param
- [ ] Root Extension registers model, schemas, and features
- [ ] GraphQL schema implements `GraphQLSchemaFactory.Interface`
- [ ] Domain events have handler abstractions with `Interface` + `Event` namespace
- [ ] `index.ts` exports abstractions only — no features, no event classes, no implementations
- [ ] All relative imports use `.js` extension
- [ ] One class per file, one import per line

## Core APIs

### `createAbstraction<T>(name: string)`

Creates a typed DI token. The generic `T` is the interface that implementations must satisfy.

| Import  | `import { createAbstraction } from "webiny/api"` |
| ------- | ------------------------------------------------ |
| Returns | `Abstraction<T>`                                 |

### `createFeature(def)`

Creates a feature definition that the framework loads as an extension.

| Import                    | `import { createFeature } from "webiny/api"`              |
| ------------------------- | --------------------------------------------------------- |
| `def.name`                | Unique feature name (convention: `"AppName/FeatureName"`) |
| `def.register(container)` | Called at startup with the DI `Container` instance        |

## Key Rules

1. **Abstractions first** — any new business logic MUST be encapsulated in `createAbstraction` + `createFeature`. Never put logic directly in an EventHandler, GraphQL resolver, or CLI command.
2. **Namespace convention** — every abstraction exports `namespace MyAbstraction { export type Interface = ...; }` so consumers can type dependencies as `MyAbstraction.Interface`.
3. **Name uniqueness** — feature names must be globally unique; use `"AppName/FeatureName"` convention.
4. **Constructor param order** — `dependencies` array must match constructor parameter order exactly.
5. **No `process.env` at runtime** — deployed API services must NEVER read `process.env`. All configuration flows through `BuildParams`.
6. **Scoping** — use cases = transient (default), services/repositories = singleton (`.inSingletonScope()`).
7. **Import extensions** — always use `.js` extensions in import paths (ESM).
8. **Value objects, not helpers** — a domain value with rules is a value object class in `domain/`; its rules live only there. `domain/` never exports a function: generation, parsing, defaults, conversion and predicates are methods or static factories on an entity or value object.
9. **Constructor injection only, except across tenants** — never resolve services by hand. Injected services act on the current tenant; to work in another tenant (root, or each of several), inject `TenantScopes` and resolve that tenant's services from the `TenantScope` its callback gets (`scope.resolve()`, `scope.resolveAll()`). See `webiny-dependency-injection`.
10. **Resolvers only route** — a GraphQL resolver calls one use case and maps its `Result`. It never checks permissions, switches scope, disables authorization or touches a repository. Switching tenant scope happens inside the use case, after its permission checks.
11. **No new abstraction for a simple mechanism** — if existing abstractions already do the thing, use them directly. To add a new abstraction, consult the architect first and explain why it deserves to exist.

## Related Skills

- **webiny-use-case-pattern** — UseCase implementation, Result handling, error types, decorators, CMS repositories
- **webiny-api-permissions** — Schema-based permissions, CRUD authorization patterns, own-record scoping, testing
- **webiny-event-handler-pattern** — EventHandler lifecycle, domain event definition and publishing, handler abstractions
- **webiny-custom-graphql-api** — GraphQL schema creation, dynamic inputs, namespaced mutations
- **webiny-http-route** — Custom HTTP endpoints via `Api.Route` and `HttpRouteHandler.Interface`
- **webiny-v5-to-v6-migration** — Side-by-side migration patterns for AI agents
- **webiny-full-stack-architect** — Top-level component, shared domain layer, BuildParam declarations
- **webiny-dependency-injection** — The `createImplementation` DI pattern and injectable services
