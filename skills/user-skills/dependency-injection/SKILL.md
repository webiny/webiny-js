---
name: webiny-dependency-injection
description: >
  The universal createImplementation DI pattern and all injectable services.
  Use this skill when the developer is writing any Webiny extension and needs to understand
  dependency injection, constructor injection, how to access Logger/BuildParams/IdentityContext,
  how to inject CMS use-cases (list/get/create/update/delete entries), or how the dependencies
  array works. This is the connective tissue across all extension types -- API, Admin, CLI,
  and Infrastructure.
---

# Dependency Injection Patterns

## TL;DR

Every Webiny extension type uses the same DI pattern: define a class implementing `*.Interface`, declare dependencies in the constructor, and export via `*.createImplementation({ implementation, dependencies })`. The DI container automatically provides the required services, ensures type safety, and validates at compile time. This pattern is the connective tissue across all extension types -- API, Admin, CLI, and Infrastructure.

## Working Context

This skill applies to both **extension developers** (working in `extensions/`) and **core developers** (working in `packages/`). The DI pattern is universal — only the import paths differ.

|                         | Extensions (`extensions/`)                                       | Core (`packages/`)                                                                                |
| ----------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **`createAbstraction`** | `from "webiny/api"` or `from "webiny/admin"`                     | `from "@webiny/feature/api"` or `from "@webiny/feature/admin"`                                    |
| **`createFeature`**     | `from "webiny/api"` or `from "webiny/admin"`                     | `from "@webiny/feature/api"` or `from "@webiny/feature/admin"`                                    |
| **Factory imports**     | `from "webiny/api/graphql"`, `from "webiny/api/cms/model"`, etc. | Direct package paths: `from "@webiny/handler-graphql/..."`, `from "@webiny/api-headless-cms/..."` |
| **Catalog paths**       | Use the `Import:` path                                           | Use the `Source:` path                                                                            |

Detect which context you're in by checking the file path: `extensions/` → extension mode, `packages/` → core mode. The `dependencies` array, constructor injection, scoping rules, and all other patterns are identical in both contexts.

## The Universal Pattern

```typescript
import { SomeFactory } from "webiny/some/path";
import { Logger, BuildParams } from "webiny/api";

class MyImplementation implements SomeFactory.Interface {
  constructor(
    private logger: Logger.Interface,
    private buildParams: BuildParams.Interface
  ) {}

  execute(/* factory-specific params */) {
    this.logger.info("Doing something...");
    // buildParams.get() returns T | null — always account for null.
    const value = this.buildParams.get<string>("MY_PARAM");
  }
}

export default SomeFactory.createImplementation({
  implementation: MyImplementation,
  dependencies: [Logger, BuildParams]
});
```

Key rules:

1. **One class per file** -- each extension file exports a single implementation.
2. **Constructor injection** -- dependencies are received as constructor parameters, in the same order as the `dependencies` array.
3. **Dependencies array** -- must exactly match the constructor parameter order and types.
4. **Interface types** -- always type constructor params as `Feature.Interface`.

## Where This Pattern Appears

| Extension Type  | Factory                | Import Path              |
| --------------- | ---------------------- | ------------------------ |
| Content Models  | `ModelFactory`         | `"webiny/api/cms/model"` |
| GraphQL Schemas | `GraphQLSchemaFactory` | `"webiny/api/graphql"`   |
| API Keys        | `ApiKeyFactory`        | `"webiny/api/security"`  |
| CLI Commands    | `CliCommandFactory`    | `"webiny/cli/command"`   |
| Pulumi Handlers | `CorePulumi`           | `"webiny/infra/core"`    |

> **Event handlers** use the same `createImplementation` pattern but are not injectable dependencies.

## Examples Across Extension Types

### API Extension (GraphQL Schema with DI)

GraphQL schemas use the **builder pattern**. The `execute` method receives a `builder` and uses `addTypeDefs` and `addResolver` to define the schema. Resolver-level DI is declared per-resolver via `dependencies` in `addResolver`, resolved at request time from the request-scoped container.

```typescript
import { GraphQLSchemaFactory } from "webiny/api/graphql";
import { IdentityContext } from "webiny/api/security";

class WhoAmISchema implements GraphQLSchemaFactory.Interface {
  async execute(
    builder: GraphQLSchemaFactory.SchemaBuilder
  ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
    builder.addTypeDefs(/* GraphQL */ `
      extend type Query {
        whoAmI: String
      }
    `);

    builder.addResolver({
      path: "Query.whoAmI",
      dependencies: [IdentityContext],
      resolver: (identityContext: IdentityContext.Interface) => {
        return () => {
          const identity = identityContext.getIdentity();
          return `Hello, ${identity.displayName}!`;
        };
      }
    });

    return builder;
  }
}

export default GraphQLSchemaFactory.createImplementation({
  implementation: WhoAmISchema,
  dependencies: []
});
```

Register `GraphQLSchemaFactory` implementations with `dependencies: []` and declare resolver dependencies in `addResolver({ dependencies })`. Never inject `IdentityContext`, `TenantContext` or a use case through the factory constructor and read it inside a resolver: the schema is cached across requests, so the resolver would keep the identity, tenant and use cases of the request that built the schema. An anonymous request can then run with an earlier editor's permissions. See the `webiny-custom-graphql-api` skill for details.

### CLI Command with DI

```typescript
import { Ui } from "webiny/cli";
import { CliCommandFactory } from "webiny/cli/command";

class MyCommandImpl implements CliCommandFactory.Interface<{ name: string }> {
  constructor(private ui: Ui.Interface) {}

  execute(): CliCommandFactory.CommandDefinition<{ name: string }> {
    return {
      name: "greet",
      description: "Greet someone",
      params: [{ name: "name", description: "Name", type: "string" }],
      handler: async params => {
        this.ui.success(`Hello, ${params.name}!`);
      }
    };
  }
}

export default CliCommandFactory.createImplementation({
  implementation: MyCommandImpl,
  dependencies: [Ui]
});
```

### Pulumi Handler with DI

```typescript
import { Ui } from "webiny/infra";
import { CorePulumi } from "webiny/infra/core";

class MyPulumiImpl implements CorePulumi.Interface {
  constructor(private ui: Ui.Interface) {}

  execute(app: any) {
    this.ui.info("Deploying with environment:", app.env);
  }
}

export default CorePulumi.createImplementation({
  implementation: MyPulumiImpl,
  dependencies: [Ui]
});
```

## Advanced Dependency Options

The `dependencies` array supports three forms per entry:

| Form                                                | Meaning                                                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `Abstraction`                                       | Single required dependency (shorthand)                                                                  |
| `[Abstraction, { optional: true }]`                 | Single optional dependency — injects `undefined` if not registered                                      |
| `[Abstraction, { multiple: true }]`                 | Multi-injection — injects **all** registered implementations as `T[]`                                   |
| `[Abstraction, { multiple: true, optional: true }]` | Multi-injection, optional — injects `undefined` if none registered (vs empty `[]` with just `multiple`) |

### Multi-injection (`{ multiple: true }`)

Use when a class needs all registered implementations of an abstraction. The container calls `resolveAll()` internally and injects the results as an array.

**Abstraction:**

```ts
interface IPageType {
  name: string;
  label: string;
  modify(form: IFormModel): void;
}

export const PageType = createAbstraction<IPageType>("PageType");

export namespace PageType {
  export type Interface = IPageType;
}
```

**Multiple implementations registered separately:**

```ts
// StaticPageType.ts
class StaticPageTypeImpl implements PageType.Interface {
  name = "static";
  label = "Static Page";
  modify(form: IFormModel) {
    /* no-op — base form is sufficient */
  }
}

export const StaticPageType = PageType.createImplementation({
  implementation: StaticPageTypeImpl,
  dependencies: []
});

// ProductPageType.ts (in another package/extension)
class ProductPageTypeImpl implements PageType.Interface {
  name = "product";
  label = "Product Page";
  modify(form: IFormModel) {
    form.fields(fields => ({
      product: fields.select().label("Product").required("Product is required")
    }));
    form.field("title").disabled(true);
    form.field("path").disabled(true);
  }
}

export const ProductPageType = PageType.createImplementation({
  implementation: ProductPageTypeImpl,
  dependencies: []
});
```

**Consumer injects the array:**

```ts
class CreatePagePresenterImpl implements CreatePagePresenter.Interface {
  constructor(
    private factory: FormModelFactory.Interface,
    private pageTypes: PageType.Interface[],
    private modifiers: CreatePageFormModifier.Interface[]
  ) {}
}

export const CreatePagePresenter = PresenterAbstraction.createImplementation({
  implementation: CreatePagePresenterImpl,
  dependencies: [
    FormModelFactory,
    [PageType, { multiple: true }],
    [CreatePageFormModifier, { multiple: true }]
  ]
});
```

**Registration — each implementation is a separate `container.register()` call:**

```ts
export const CreatePageFeature = createFeature({
  name: "CreatePage",
  register(container) {
    container.register(StaticPageType); // first PageType impl
    container.register(ProductPageType); // second PageType impl
    container.register(CreatePagePresenter);
  }
});
```

When `CreatePagePresenter` is resolved, `pageTypes` receives `[StaticPageTypeImpl, ProductPageTypeImpl]` in registration order.

### Optional dependency (`{ optional: true }`)

Use when a dependency may not be registered. The container injects `undefined` instead of throwing.

```ts
class MyPresenterImpl {
  constructor(
    private required: RequiredService.Interface,
    private analytics: AnalyticsService.Interface | undefined
  ) {}
}

export const MyPresenter = Abstraction.createImplementation({
  implementation: MyPresenterImpl,
  dependencies: [RequiredService, [AnalyticsService, { optional: true }]]
});
```

### Another tenant's services (`TenantScopes`) — API only

Everything injected into a constructor belongs to the current tenant: its repositories, storage and caches act on that tenant. To work in another tenant (the root tenant, or each of a list of tenants), inject `TenantScopes` and run the work in that tenant's scope. The callback gets a `TenantScope`, and you resolve the services you need from it. This is the one sanctioned place to resolve services by hand: an injected service of the current tenant can't be used in another tenant's scope (it throws `StaleKernelExecutionError`).

```ts
import { TenantScopes } from "webiny/api/tenancy";
import { GetApiKeyBySlugUseCase } from "webiny/api/security/api-key";

class SharedRootTenantApiKeyImpl implements ApiKeyFactory.Interface {
  constructor(private tenantScopes: TenantScopes.Interface) {}

  async execute() {
    // The key is stored in the root tenant: read it in the root tenant's scope.
    const result = await this.tenantScopes.withRootTenant(scope => {
      return scope.resolve(GetApiKeyBySlugUseCase).execute("frontend-integration");
    });
    // ...
  }
}

export default ApiKeyFactory.createImplementation({
  implementation: SharedRootTenantApiKeyImpl,
  dependencies: [TenantScopes]
});
```

- `withTenant(tenant, cb, opts?)`, `withRootTenant(cb)`, `withEachTenant(tenants, cb)`.
- Use `scope.resolveAll(Abstraction)` where you would inject `[Abstraction, { multiple: true }]`.
- Resolve services only inside the callback, and don't let them escape it. Plain values (ids, an identity, results) may cross scopes.
- The callback runs as the caller's identity, checked against the target tenant's permissions.
- A request caches the 10 most recently used idle scopes (set with `<Api.BuildParam paramName="TenantScopeCacheSize" value={…} />`) and releases older ones, so a loop over many tenants keeps its memory bounded. A scope with a callback still running is never released: loop over tenants one at a time (`withEachTenant`), not with `Promise.all` over every tenant.

#### Each scope runs on its tenant's storage

A deploy can declare extra storages next to its default one (`Infra.Core.TenantStorage.*`; see `webiny-infrastructure-extensions`). Every scope runs on one storage, and `scope.storage` names it:

- The one the tenant's core `settings.storage` names. Every tenant's record names one. To ask which storage is the default, inject `TenantStorages` (`getDefault()`, `isDefault(id)`): an id never says so.
- **Root always runs on the default storage**, whatever its `settings.storage` says: the deploy fixes it.
- `withTenant(tenant, cb, { storage })` overrides it. Scopes are cached per tenant _and_ storage.
- A storage the deploy doesn't declare throws `TenantStorageNotConfiguredError` ("storage `x` is not configured") before anything connects.

Storage features (core, CMS, ACO, audit logs) register **in the scope**, from that storage's `TenantStorageBackend`. The root container keeps only process-wide things: clients, tables, connection pools. So your feature code never picks a storage: resolve services from the scope and they act on the right database. Never register storage-specific code in the root container: lists (`resolveAll`, decorators, event handlers) also return the root's registrations, so it would run in scopes on every other storage too.

Cross-storage work needs nothing special: a child on storage B reading its parent's permissions runs `withTenant(parent, …)`, which builds the parent's scope on storage A. `withEachTenant` visits each tenant on its own storage.

#### Root is the catalog

Every request starts in root's scope: the request reads the requested tenant's record there, then builds that tenant's scope on the storage the record names. Root owns data every tenant shares:

- every tenant's core record, at every level (`parent`, `path`, `settings.storage`)
- the global key-value store (`GlobalKeyValueStore`)
- every Tenant Manager entry
- the open websocket connections of every tenant (`ConnectionRegistry`)

In a scope on another storage, the tenant use cases (`GetTenantByIdUseCase`, `ListTenantsUseCase`, …), `GlobalKeyValueStore` and the websocket use cases already read and write through root's scope, so inject them as usual. `ConnectionRegistry` itself answers about all tenants: for the current tenant's connections, use `WebsocketsListConnectionsUseCase` (`webiny/api`). A tenant's own `KeyValueStore` stays on its storage. For root-owned data of your own, use `withRootTenant`. When a sub-tenant's caller must reach root's data, the use case owns the switch: it checks access in the caller's own scope first, then runs the root call without authorization, since the caller holds no permissions in root. The repository it resolves in root's scope is plain code that knows nothing about scopes. The Tenant Manager's use cases work this way:

```ts
async execute(tenantId: string) {
  // Access is checked in the caller's own scope.
  const access = await this.tenantAccess.canManage(tenantId);
  if (access.isFail()) {
    return Result.fail(access.error);
  }

  // Root's scope takes over the caller's identity; the caller holds no permissions there.
  return this.identityContext.withoutAuthorization(() => {
    return this.tenantScopes.withRootTenant(scope => {
      return scope.resolve(DeleteTenantEntryRepository).execute(tenantId);
    });
  });
}
```

Keep the switch out of GraphQL resolvers and schema factories: they call a use case. And don't wrap `withoutAuthorization` + `withRootTenant` in an abstraction of its own: they are already the abstractions for this.

## Container API Reference

### Registration

| Method                                              | Description                                                                                                                                                                                                      |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `container.register(Impl)`                          | Register a class implementation. Returns `RegistrationBuilder` with `.inSingletonScope()`. Multiple registrations of the same abstraction accumulate — `resolve()` returns the last, `resolveAll()` returns all. |
| `container.registerInstance(Abstraction, instance)` | Register a pre-built instance (no constructor resolution).                                                                                                                                                       |
| `container.registerFactory(Abstraction, factory)`   | Register a factory function. Called on every `resolve()`.                                                                                                                                                        |
| `container.registerDecorator(Decorator)`            | Register a decorator that wraps resolved instances. Applied in registration order.                                                                                                                               |
| `container.registerComposite(Composite)`            | Register a composite that aggregates all implementations behind a single `resolve()`.                                                                                                                            |

### Resolution

| Method                              | Description                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `container.resolve(Abstraction)`    | Resolve single instance (last registered wins). Throws if not registered.     |
| `container.resolveAll(Abstraction)` | Resolve all registered implementations as `T[]`. Returns empty array if none. |
| `container.createChildContainer()`  | Create a child container that inherits parent registrations.                  |

### Lifetime Scopes

- **Transient** (default): New instance on every `resolve()`.
- **Singleton** (`.inSingletonScope()`): Cached after first resolution, one instance per container.

**Convention:** Use cases = transient. Repositories, gateways, services, registries = singleton.

### Decorators

Decorators wrap resolved instances. The decoratee is always the **last** constructor parameter. The `dependencies` array does NOT include the decoratee.

```ts
class LoggingServiceDecorator implements MyService.Interface {
  constructor(
    private logger: Logger.Interface,
    private decoratee: MyService.Interface // LAST param — injected automatically
  ) {}

  execute() {
    this.logger.info("Before");
    this.decoratee.execute();
  }
}

export const MyServiceLoggingDecorator = MyService.createDecorator({
  decorator: LoggingServiceDecorator,
  dependencies: [Logger] // decoratee is NOT listed
});

// Registration:
container.registerDecorator(MyServiceLoggingDecorator);
```

#### Decorating a use case or repository

Use cases and repositories (API and Admin) return `Result<T, E>`, so a decorator implements the same `Return` type and hands the decoratee's `Result` on. It never throws, and it never swallows or renames the error. A gateway decorator is different: gateways throw (on the Admin side, only `GatewayError`), so a gateway decorator lets the error through. On the Admin side, a use case's errors are domain errors: a decorator that fails on its own returns a domain error class or a `DomainError`, never a `GatewayError`.

```ts
import { Notifications } from "webiny/admin";
import { PublishPageUseCase } from "webiny/admin/website-builder/pages";

class PublishPageWithIssues implements PublishPageUseCase.Interface {
  constructor(
    private notifications: Notifications.Interface,
    private decoratee: PublishPageUseCase.Interface
  ) {}

  async execute(params: { id: string }): PublishPageUseCase.Return {
    const result = await this.decoratee.execute(params);
    if (result.isFail() && result.error.is("PUBLISH_VALIDATION_FAILED")) {
      this.notifications.error({ title: "Fix the publish issues first." });
    }
    return result; // unchanged, success or failure
  }
}

export const PublishPageWithIssuesDecorator = PublishPageUseCase.createDecorator({
  decorator: PublishPageWithIssues,
  dependencies: [Notifications]
});
```

### Composites

Composites aggregate multiple implementations behind a single `resolve()` call. Created via `Abstraction.createComposite()`:

```ts
class AllValidatorsComposite implements Validator.Interface {
  constructor(private validators: Validator.Interface[]) {}

  validate(input: unknown) {
    for (const v of this.validators) v.validate(input);
  }
}

export const ValidatorComposite = Validator.createComposite({
  implementation: AllValidatorsComposite,
  dependencies: [[Validator, { multiple: true }]]
});

// Registration:
container.registerComposite(ValidatorComposite);
```

## Key Rules

1. Always import from the **feature path**, not the package root.
2. Use `Feature.Interface` for constructor parameter types.
3. The `dependencies` array order must match the constructor parameter order.
4. Read the `abstractions.ts` file in the feature folder to see available methods.
5. Extensions with no dependencies use `dependencies: []`.
6. `BuildParams.get<T>(name)` returns `T | null` — always type the receiving property/variable as nullable (e.g. `string | null`) and handle the `null` case.
7. **BuildParam declarations belong inside the extension's `Extension.tsx`**, not in `webiny.config.tsx`. Expose required params as React props on the extension component so the consumer decides where values come from (see `webiny-full-stack-architect` skill for the full pattern).
8. For multi-injection, type the constructor param as `T[]` and use `[Abstraction, { multiple: true }]` in the dependencies array.
9. Each implementation of a multi-bound abstraction is a separate `container.register()` call — they accumulate.
10. Never resolve services by hand, with one exception: to work in another tenant, inject `TenantScopes` and resolve that tenant's services from the `TenantScope` its callback gets (see above).
11. A decorator or override of a use case or repository returns a `Result`, passing the decoratee's on unchanged. A decorator or override of an Admin gateway throws only `GatewayError`; an Admin repository override wraps it with `DomainError.from(error)`.

## Related Skills

- `webiny-custom-graphql-api` -- DI in GraphQL schema extensions
- `webiny-cli-extensions` -- DI in CLI command extensions
- `webiny-full-stack-architect` -- Full-stack extension skeleton and registration pattern
- `webiny-api-architect` -- API-side architecture using DI
- `webiny-admin-architect` -- Admin-side architecture using DI
