---
name: webiny-admin-architect
description: >
  Admin-side architecture patterns for Webiny extensions. Use this skill when building
  frontend features with headless features (UseCase/Repository/Gateway), presentation
  features (Presenter/ViewModel/hooks/components), MobX-based presenters, RegisterFeature,
  value objects for domain values, and Admin BuildParams. Covers the admin/ directory structure for both features/ and
  presentation/ layers.
---

# Admin Architecture Patterns

## TL;DR

Admin extensions are React components that register headless features (business logic with no UI) and presentation features (MobX presenters, React hooks, components). Headless features live in `admin/features/` and follow **UseCase → Repository → Gateway** layering. Presentation features live in `admin/presentation/` and add a **Presenter** (MobX view model) layer on top. Both use `createFeature` and `createAbstraction` from `webiny/admin`.

**Use cases and repositories return `Result`, exactly like the API side.** `execute` returns `Promise<Result<T, E>>`, and `E` is a union of errors that extend `BaseError` with a `code`. The gateway is the bottom layer: it **throws `GatewayError`**, and the repository wraps that with `DomainError.from(error)` into a failed `Result`, so nothing above the repository depends on the gateway layer. Nobody above the repository uses `try/catch`; they check `result.isFail()`.

**All features — both headless and presentation — MUST provide a `resolve` function** in `createFeature`. This is how the `useFeature` hook accesses resolved instances from the DI container. Without `resolve`, the feature cannot be consumed from React.

## Working Context

This skill applies to both **extension developers** (working in `extensions/`) and **core developers** (working in `packages/`). The architecture patterns are identical — only imports differ.

|                   | Extensions (`extensions/`)                                                              | Core (`packages/`)                                                                                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Imports**       | `webiny/admin`, `webiny/admin/ui`, `webiny/admin/cms/entry/editor`                      | `@webiny/app`, `@webiny/admin-ui`, `@webiny/app-headless-cms/...`                                                                                                                                     |
| **Catalog paths** | Use the `Import:` path                                                                  | Use the `Source:` path                                                                                                                                                                                |
| **MobX wrapper**  | `createReactiveComponent` from `webiny/admin`                                           | `createReactiveComponent` from `@webiny/app-admin` (never import `observer` from `mobx-react-lite` directly — the only exception is `@webiny/app-admin` itself, which is the source of the re-export) |
| **Entry point**   | React component as `export default` in a file targeted by `<Admin.Extension src={...}>` | React component registered by the package initializer                                                                                                                                                 |

Detect which context you're in by checking the file path: `extensions/` → extension mode, `packages/` → core mode.

## Admin Directory Structure

```
admin/
├── Extension.tsx         # Admin entry point (React component)
├── domain/               # Value objects for admin-only domain values (one class per file)
├── features/             # Headless features (business logic, no UI)
│   └── EnableThing/
│       ├── abstractions.ts
│       ├── EnableThingUseCase.ts
│       ├── EnableThingRepository.ts
│       ├── EnableThingGateway.ts
│       └── feature.ts
└── presentation/         # Presentation layer (hooks, components, presenters)
    └── CurrentThing/
        ├── abstractions.ts   # Presenter + ViewModel interfaces
        ├── CurrentThingPresenter.ts    # MobX-based view model
        ├── useCurrentThing.ts          # React hook for consumers
        ├── feature.ts                  # createFeature registration
        └── components/                 # React UI components
```

## Admin Extension Entry Point

The Admin entry point is a React component that registers features, providers, UI decorators, and config:

```tsx
// src/admin/Extension.tsx
import React from "react";
import { AdminConfig, RegisterFeature } from "webiny/admin";
import { CurrentThingFeature } from "./presentation/CurrentThing/feature.js";
import { EnableThingFeature } from "./features/EnableThing/index.js";
import { CurrentThingProvider } from "./presentation/CurrentThing/CurrentThingProvider.js";
import { ThingListView } from "./presentation/ThingListView/ThingListView.js";

export const Extension = () => {
  return (
    <>
      {/* Register headless features (use cases, repositories, gateways) */}
      <RegisterFeature feature={EnableThingFeature} />

      {/* Register presentation features (presenters, view models) */}
      <RegisterFeature feature={CurrentThingFeature} />

      {/* Providers and UI components */}
      <CurrentThingProvider />
      <ThingListView />

      {/* Admin config (menus, routes, etc.) */}
      <AdminConfig>{/* Menu items, route definitions, etc. */}</AdminConfig>
    </>
  );
};
```

## Headless Features (`features/`)

Headless features contain business logic with no UI — use cases, repositories, and gateways. They follow the same layering as API features but use `webiny/admin` imports.

### Abstractions

Each use case and repository declares an **errors interface** (`IXxxErrors`), its `Error` union is `IXxxErrors[keyof IXxxErrors]`, and `execute` returns `Result`. The use case's errors interface is a superset of its repository's. Every errors interface includes `domain: DomainError`, the generic domain error for any code the feature doesn't declare (the API can answer with any code). The gateway returns plain values and throws `GatewayError`; only the gateway's own contract names it.

```ts
// src/admin/features/EnableThing/abstractions.ts
import { createAbstraction } from "webiny/admin";
import type { Result, DomainError, GatewayError } from "webiny/admin";
import type { Thing } from "~/admin/domain/Thing.js";
import type { ThingNotFoundError, ThingValidationError } from "~/admin/domain/errors.js";

// Use case

export interface IEnableThingErrors {
  notFound: ThingNotFoundError;
  validation: ThingValidationError;
  domain: DomainError;
}

type UseCaseError = IEnableThingErrors[keyof IEnableThingErrors];

export interface IEnableThingUseCase {
  execute(id: string): Promise<Result<Thing, UseCaseError>>;
}

export const EnableThingUseCase = createAbstraction<IEnableThingUseCase>("EnableThingUseCase");

export namespace EnableThingUseCase {
  export type Interface = IEnableThingUseCase;
  export type Error = UseCaseError;
  export type Return = Promise<Result<Thing, UseCaseError>>;
}

// Repository

export interface IEnableThingRepositoryErrors {
  notFound: ThingNotFoundError;
  validation: ThingValidationError;
  domain: DomainError;
}

type RepositoryError = IEnableThingRepositoryErrors[keyof IEnableThingRepositoryErrors];

export interface IEnableThingRepository {
  execute(id: string): Promise<Result<Thing, RepositoryError>>;
}

export const EnableThingRepository =
  createAbstraction<IEnableThingRepository>("EnableThingRepository");

export namespace EnableThingRepository {
  export type Interface = IEnableThingRepository;
  export type Error = RepositoryError;
  export type Return = Promise<Result<Thing, RepositoryError>>;
}

// Gateway

export interface IEnableThingGateway {
  // `null` when the API answers with no record and no error.
  execute(id: string): Promise<ThingDto | null>;
}

export const EnableThingGateway = createAbstraction<IEnableThingGateway>("EnableThingGateway");

export namespace EnableThingGateway {
  export type Interface = IEnableThingGateway;
  // Thrown, never returned: the repository turns it into a failed `Result`.
  export type Error = GatewayError;
  export type Return = Promise<ThingDto | null>;
}
```

**Synchronous getters stay plain values.** A repository method that only reads MobX state that is already in memory (`getConfig(): Config | undefined`, `getItems()`) cannot fail and is read while rendering, so it returns the value. Here `undefined` means "not loaded yet". Every async (I/O) method returns `Result`.

### Errors

Declare one class per error in the feature's domain, extending `BaseError`, **with the same `code` (and `data` shape) the API uses**. API codes are namespaced by domain (`Aco/Folder/NotFound`), so the admin reuses them instead of inventing its own.

```ts
// src/admin/domain/errors.ts
import { BaseError } from "webiny/admin";

export class ThingNotFoundError extends BaseError<{ thing: { id: string } }> {
  override readonly code = "MyExt/Thing/NotFound" as const;

  constructor(id: string) {
    super({ message: "Thing not found!", data: { thing: { id } } });
  }
}

export class ThingValidationError extends BaseError {
  override readonly code = "MyExt/Thing/ValidationError" as const;

  constructor(message: string) {
    super({ message });
  }
}
```

- **An error the API returns arrives as a `DomainError`** carrying the API's `code`, `message` and `data`, unchanged, with the gateway's `GatewayError` as `reason`. The class describes its type and gives autocomplete; the code is what identifies it.
- **An error the admin raises itself** (a client-side check, a record the API didn't return) is a real instance of the class. When it means the same thing as an API error, it _is_ that class.
- **Read an error with `error.is(code)`, never `instanceof`.** `is` autocompletes every code in the union, accepts any other string, and narrows `data`. At runtime it only compares `error.code`, so it matches both an API error and one the admin raised.

```ts
const result = await enableThing.execute(id);

if (result.isFail()) {
  const error = result.error; // ThingNotFoundError | ThingValidationError | DomainError

  if (error.is("MyExt/Thing/NotFound")) {
    // Narrowed to ThingNotFoundError: `data` is typed.
    showSnackbar(`Thing ${error.data.thing.id} no longer exists.`);
  } else if (error.is("SOME_PLUGIN_CODE")) {
    // A code nobody declared: accepted, narrowed to DomainError with that code, `data` untyped.
    console.log(error.data);
  } else {
    showSnackbar(error.message);
  }
  return;
}

const thing = result.value;
```

`error.code === "MyExt/Thing/NotFound"` also compiles and autocompletes, and is fine when you only need `code` or `message`. It can't narrow `data`, because `DomainError` (any code) is always in the union.

**A missing record is a failure, never a value.** There is no `Result.ok(null)`: a lookup that finds nothing fails with the domain's NotFound error.

### Use Case and Repository Implementation

```ts
// src/admin/features/EnableThing/EnableThingUseCase.ts
import { EnableThingUseCase as UseCaseAbstraction } from "./abstractions.js";
import { EnableThingRepository } from "./abstractions.js";

class EnableThingUseCaseImpl implements UseCaseAbstraction.Interface {
  constructor(private repository: EnableThingRepository.Interface) {}

  async execute(id: string): UseCaseAbstraction.Return {
    const result = await this.repository.execute(id);
    if (result.isFail()) {
      return result;
    }

    // ... more steps, each returning `Result.fail(...)` on failure
    return result;
  }
}

export const EnableThingUseCase = UseCaseAbstraction.createImplementation({
  implementation: EnableThingUseCaseImpl,
  dependencies: [EnableThingRepository]
});
```

The repository is where the gateway's error becomes a failed `Result`. It wraps it with `DomainError.from(error)`, which keeps the `code`, `message` and `data` **unchanged** (it never renames a code or drops `data`) and the original error as `reason`. It turns "no record" into the NotFound error, and updates its cache only on success. `DomainError.from` is the one place a repository could later map a code onto a specific domain class, without changing any public type:

```ts
// src/admin/features/EnableThing/EnableThingRepository.ts
import { Result, DomainError } from "webiny/admin";
import { ThingNotFoundError } from "~/admin/domain/errors.js";
import { EnableThingRepository as RepositoryAbstraction } from "./abstractions.js";
import { EnableThingGateway } from "./abstractions.js";

class EnableThingRepositoryImpl implements RepositoryAbstraction.Interface {
  constructor(private gateway: EnableThingGateway.Interface) {}

  async execute(id: string): RepositoryAbstraction.Return {
    let dto: ThingDto | null;
    try {
      dto = await this.gateway.execute(id);
    } catch (error) {
      // Same code, message and data as what the gateway threw; the original is `error.reason`.
      return Result.fail(DomainError.from(error));
    }

    if (!dto) {
      return Result.fail(new ThingNotFoundError(id));
    }

    return Result.ok(Thing.create(dto));
  }
}
```

A **use case that calls a gateway directly** (no repository) does the repository's job itself: the same `try/catch` around the gateway call, `Result.fail(DomainError.from(error))`, and NotFound for a missing record.

### Feature Registration

Headless features **must** provide a `resolve` function that returns the resolved use case (or multiple exports). This is what makes the feature consumable via `useFeature()` in the presentation layer:

```ts
// src/admin/features/EnableThing/feature.ts
import { createFeature } from "webiny/admin";
import { EnableThingUseCase as UseCase } from "./abstractions.js";
import { EnableThingUseCase } from "./EnableThingUseCase.js";
import { EnableThingRepository } from "./EnableThingRepository.js";
import { EnableThingGateway } from "./EnableThingGateway.js";

export const EnableThingFeature = createFeature({
  name: "EnableThing",
  register(container) {
    container.register(EnableThingUseCase);
    container.register(EnableThingRepository).inSingletonScope();
    container.register(EnableThingGateway).inSingletonScope();
  },
  resolve(container) {
    return {
      useCase: container.resolve(UseCase)
    };
  }
});
```

## The `useFeature` Hook — Bridging DI and React

`useFeature` is the standard way to access headless features from React. It resolves the feature from the DI container and returns whatever `resolve` returned:

```tsx
import { useFeature } from "webiny/admin";
import { EnableThingFeature } from "~/features/EnableThing/feature.js";

// In a presentation hook or component:
const { useCase } = useFeature(EnableThingFeature);
const result = await useCase.execute(id);
if (result.isFail()) {
  showSnackbar(result.error.message);
}
```

Presentation hooks wrap `useFeature` to provide a clean, typed API to React components. **A hook that only passes a use case through returns its `Result`** (here `enableThing` returns `Promise<Result<Thing, EnableThingUseCase.Error>>`). A hook that does work with the outcome (shows a snackbar, sets state, returns a fallback) keeps its own signature and branches on `result.isFail()`:

```tsx
// src/admin/presentation/EnableThing/useEnableThing.ts
import { useFeature } from "webiny/admin";
import { EnableThingFeature } from "~/features/EnableThing/feature.js";

export function useEnableThing() {
  const { useCase } = useFeature(EnableThingFeature);

  return {
    enableThing: useCase.execute.bind(useCase)
  };
}
```

### Common `useFeature` patterns

**Multiple features in one hook:**

```tsx
export function useAuthentication() {
  const { useCase: logInUseCase } = useFeature(LogInFeature);
  const { useCase: logOutUseCase } = useFeature(LogOutFeature);

  return {
    login: logInUseCase.execute.bind(logInUseCase),
    logout: logOutUseCase.execute.bind(logOutUseCase)
  };
}
```

**MobX reactive state synced to React:**

```tsx
export function useIdentity() {
  const { identityContext } = useFeature(IdentityContextFeature);

  const [identity, setIdentity] = useState(identityContext.getIdentity());

  useEffect(() => {
    return autorun(() => {
      setIdentity(identityContext.getIdentity());
    });
  }, [identityContext]);

  return { identity, isAuthenticated: identity.isAuthenticated };
}
```

## Presentation Features (`presentation/`)

Presentation features contain the UI layer — a **Presenter** (MobX view model) that produces a ViewModel for React, plus hooks and components. The Presenter typically depends on a **headless feature abstraction** (use case or service) for data and actions — it does NOT duplicate the repository/gateway layering.

### Typical Pattern: Presenter depends on a headless feature

The Presenter injects a headless feature's use case or service as a DI dependency:

```ts
// src/admin/presentation/CurrentThing/abstractions.ts
import { createAbstraction } from "webiny/admin";
import type { MyEntity } from "~/shared/MyEntity.js";

export interface ICurrentThingVm {
  loading: boolean;
  entity: MyEntity | undefined;
  error: Error | undefined;
}

export interface ICurrentThingPresenter {
  vm: ICurrentThingVm;
  init(): void;
}

export const CurrentThingPresenter =
  createAbstraction<ICurrentThingPresenter>("CurrentThingPresenter");

export namespace CurrentThingPresenter {
  export type Interface = ICurrentThingPresenter;
  export type ViewModel = ICurrentThingVm;
}
```

```ts
// src/admin/presentation/CurrentThing/feature.ts
import { createFeature } from "webiny/admin";
import { CurrentThingPresenter as PresenterAbstraction } from "./abstractions.js";
import { CurrentThingPresenter } from "./CurrentThingPresenter.js";

export const CurrentThingFeature = createFeature({
  name: "CurrentThing",
  register(container) {
    container.register(CurrentThingPresenter);
  },
  resolve(container) {
    return {
      presenter: container.resolve(PresenterAbstraction)
    };
  }
});
```

The Presenter implementation injects the headless feature's abstraction (e.g., a use case):

```ts
// src/admin/presentation/CurrentThing/CurrentThingPresenter.ts
import { GetThingUseCase } from "~/features/GetThing/abstractions.js";

class CurrentThingPresenterImpl implements CurrentThingPresenter.Interface {
  vm: CurrentThingPresenter.ViewModel = { loading: false, entity: undefined, error: undefined };

  constructor(private getThingUseCase: GetThingUseCase.Interface) {}

  async init() {
    this.vm.loading = true;
    const result = await this.getThingUseCase.execute();

    runInAction(() => {
      this.vm.loading = false;
      if (result.isFail()) {
        this.vm.error = result.error;
        return;
      }
      this.vm.entity = result.value;
    });
  }
}

export default CurrentThingPresenter.createImplementation({
  implementation: CurrentThingPresenterImpl,
  dependencies: [GetThingUseCase]
});
```

### One-off Pattern: Presenter with its own repository/gateway

On rare occasions, when a presentation feature does not contain reusable business logic (no headless feature to depend on), the presentation feature can contain its own repository and gateway alongside the presenter:

```ts
// src/admin/presentation/Dashboard/feature.ts — one-off, no headless feature
import { createFeature } from "webiny/admin";
import { DashboardPresenter as PresenterAbstraction } from "./abstractions.js";
import { DashboardPresenter } from "./DashboardPresenter.js";
import { DashboardRepository } from "./DashboardRepository.js";
import { DashboardGateway } from "./DashboardGateway.js";

export const DashboardFeature = createFeature({
  name: "Dashboard",
  register(container) {
    container.register(DashboardPresenter);
    container.register(DashboardRepository).inSingletonScope();
    container.register(DashboardGateway).inSingletonScope();
  },
  resolve(container) {
    return {
      presenter: container.resolve(PresenterAbstraction)
    };
  }
});
```

> **Prefer the typical pattern.** Only use the one-off pattern when the business logic is truly presentation-specific and will never be reused by other features.

## Observable Service Implementation

For long-lived services that hold observable state (e.g., project config, feature flags):

```ts
import { makeAutoObservable, runInAction } from "mobx";
import { WcpService as ServiceAbstraction, WcpGateway } from "./abstractions.js";

class WcpServiceImpl implements ServiceAbstraction.Interface {
  private project: ILicense | null = null;

  constructor(private gateway: WcpGateway.Interface) {
    makeAutoObservable(this);
  }

  getProject(): ILicense {
    return this.project;
  }

  async loadProject(): Promise<void> {
    const data = await this.gateway.fetchProject();
    runInAction(() => {
      this.project = data;
    });
  }
}

export const WcpService = ServiceAbstraction.createImplementation({
  implementation: WcpServiceImpl,
  dependencies: [WcpGateway]
});
```

- Registered in **singleton scope** — long-lived, holds state
- Use `makeAutoObservable(this)` in the constructor
- Wrap async state mutations in `runInAction`

## Repository with Observable State

Repositories own domain data and cache. They use MobX for reactivity. The async load returns `Result`; the synchronous getter reads memory and stays a plain value:

```ts
import { makeAutoObservable, runInAction } from "mobx";
import { Result, DomainError } from "webiny/admin";
import {
  NextjsConfigRepository as RepositoryAbstraction,
  NextjsConfigGateway,
  NextjsConfig
} from "./abstractions.js";

class NextjsConfigRepositoryImpl implements RepositoryAbstraction.Interface {
  private config: NextjsConfig | undefined = undefined;

  constructor(private gateway: NextjsConfigGateway.Interface) {
    makeAutoObservable(this);
  }

  // `undefined` until `loadConfig()` succeeds.
  getConfig(): NextjsConfig | undefined {
    return this.config;
  }

  async loadConfig(): Promise<Result<void, RepositoryAbstraction.Error>> {
    if (this.config) {
      return Result.ok(); // Already loaded — cache hit
    }

    let config: NextjsConfig;
    try {
      config = await this.gateway.getConfig();
    } catch (error) {
      return Result.fail(DomainError.from(error));
    }

    runInAction(() => {
      this.config = config;
    });
    return Result.ok();
  }
}

export const NextjsConfigRepository = RepositoryAbstraction.createImplementation({
  implementation: NextjsConfigRepositoryImpl,
  dependencies: [NextjsConfigGateway]
});
```

## Gateway Implementation (GraphQL)

Gateways handle external I/O. **A gateway throws `GatewayError` and nothing else**, carrying the source's own `code`, `message` and `data`. A gateway can talk to anything (the API, an upload, local storage), so `GatewayError` says nothing about the transport; a failure with no code of its own gets `"Core/Error/Unknown"` (`GatewayError.DEFAULT_CODE`, the same as `DomainError.DEFAULT_CODE`). A gateway doesn't read or map codes. `GatewayError` stays in the gateway layer: the repository wraps it in a `DomainError`.

For GraphQL, wrap the call in `unwrapGraphQLResponse`. It always returns an object, `{ data, meta? }`, or throws a `GatewayError` for anything that went wrong. Read `data` from it (`const { data } = await ...`), and `meta` too for a list:

```ts
import { NextjsConfigGateway as GatewayAbstraction } from "./abstractions.js";
import { MainGraphQLClient, unwrapGraphQLResponse } from "webiny/admin";

const GET_NEXTJS_CONFIG = /* GraphQL */ `
  query GetNextjsConfig {
    websiteBuilder {
      getNextjsConfig {
        data
        error {
          code
          message
          data
        }
      }
    }
  }
`;

type GetNextjsConfigResponse = {
  websiteBuilder: {
    getNextjsConfig:
      | { data: string; error: null }
      | { data: null; error: { code: string; message: string; data: any } };
  };
};

class NextjsGraphQLGateway implements GatewayAbstraction.Interface {
  constructor(private client: MainGraphQLClient.Interface) {}

  async getConfig(): GatewayAbstraction.Return {
    const { data } = await unwrapGraphQLResponse(async () => {
      const response = await this.client.execute<GetNextjsConfigResponse>({
        query: GET_NEXTJS_CONFIG
      });

      return response.websiteBuilder.getNextjsConfig; // { data, error }
    });

    return data;
  }
}

export const NextjsConfigGateway = GatewayAbstraction.createImplementation({
  implementation: NextjsGraphQLGateway,
  dependencies: [MainGraphQLClient]
});
```

What `unwrapGraphQLResponse` does:

| What happens                                                     | What it throws or returns                                                                                            |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| The callback throws a `GatewayError`                             | rethrows it unchanged                                                                                                |
| The callback throws `{ code, message }` (status not 200)         | `GatewayError` with that `code` and `message`                                                                        |
| The callback throws an `Error` whose `cause` is GraphQL `errors` | `GatewayError` with the first error's message, its `extensions.code` (or `"Core/Error/Unknown"`), `data: { errors }` |
| The callback throws anything else                                | `GatewayError` with `"Core/Error/Unknown"` and the original message                                                  |
| The envelope has an `error`                                      | `GatewayError` with exactly the envelope's `code`, `message` and `data`                                              |
| The envelope has `data` (including `null`)                       | returns `{ data }`; the repository turns `null` data into the NotFound error                                         |
| The envelope also has `meta` (a list operation)                  | returns `{ data, meta }`, so the pagination `meta` (cursor, hasMoreItems, totalCount) reaches the gateway            |

The result's shape never depends on the query: `data` is always there, and `meta` is there when the envelope has one. A list operation answers `{ data, meta, error }`; the result's `meta` is typed from the envelope's `meta` (optional, so default it):

```ts
type ListRedirectsResponse = {
  websiteBuilder: {
    listRedirects: {
      data: RedirectDto[] | null;
      meta: { cursor: string | null; hasMoreItems: boolean; totalCount: number } | null;
      error: { code: string; message: string; data: any } | null;
    };
  };
};

async list(params: ListRedirectsParams): GatewayAbstraction.Return {
  const { data, meta } = await unwrapGraphQLResponse(async () => {
    const response = await this.client.execute<ListRedirectsResponse>({
      query: LIST_REDIRECTS,
      variables: params
    });

    return response.websiteBuilder.listRedirects; // { data, meta, error }
  });

  return {
    items: data ?? [],
    meta: meta ?? { cursor: null, hasMoreItems: false, totalCount: 0 }
  };
}
```

Using it is optional. Without it, a gateway does the same by hand — the contract is only that it throws `GatewayError`:

```ts
import { GatewayError } from "webiny/admin";

async getConfig(): GatewayAbstraction.Return {
  let response: GetNextjsConfigResponse;
  try {
    response = await this.client.execute<GetNextjsConfigResponse>({ query: GET_NEXTJS_CONFIG });
  } catch (error) {
    throw GatewayError.from(error);
  }

  const envelope = response.websiteBuilder.getNextjsConfig;
  if (envelope.error) {
    throw new GatewayError(envelope.error); // the API's code, message and data, unchanged
  }

  return envelope.data;
}
```

**Key points:**

- Define the GraphQL query as a string constant with `/* GraphQL */` comment for syntax highlighting
- Type the response shape explicitly, including `data: X | null` when the API can answer with no record
- Select `error { code message data }`, so the API's whole error reaches the caller
- Inject `MainGraphQLClient` from `webiny/admin` — it's preconfigured for the main GQL endpoint
- Never `throw new Error(envelope.error.message)`: that drops the `code` and `data`

## Composite Features (Aggregating Child Features)

When grouping related features, create a composite with no `resolve`:

```ts
import { createFeature } from "webiny/admin";

export const FoldersFeature = createFeature({
  name: "Folders",
  register(container) {
    CreateFolderFeature.register(container);
    UpdateFolderFeature.register(container);
    DeleteFolderFeature.register(container);
  }
});
```

## Extending Features (Decorators)

Decorators add cross-cutting concerns without modifying the core implementation:

```ts
class ListFoldersUseCaseWithLoading implements UseCaseAbstraction.Interface {
  constructor(
    private loadingRepository: FoldersLoadingRepository.Interface,
    private decoratee: UseCaseAbstraction.Interface // decoratee is LAST
  ) {}

  async execute(): UseCaseAbstraction.Return {
    const execution = this.decoratee.execute();
    return this.loadingRepository.runCallBack(execution, LoadingActionsEnum.list);
  }
}
```

A use-case or repository decorator implements the same `Return` type and passes the `Result` through (or returns its own `Result.fail(...)`, with a domain error class or a `DomainError`, never a `GatewayError`). A gateway decorator keeps throwing `GatewayError`.

Register with `container.registerDecorator()`:

```ts
export const MyExtensionFeature = createFeature({
  name: "MyExtension",
  register(container) {
    container.registerDecorator(MyPresenterDecorator);
  }
});
```

**Rules:**

- Implements the same interface as the decorated abstraction
- Constructor: extra dependencies first, `decoratee` **last**
- The `dependencies` array does NOT include the decoratee

## Errors Your Backend Extension Returns

When your API extension returns an error code core doesn't know, the gateway already passes its `code`, `message` and `data` through, so the failed `Result` carries it unchanged. For example, a backend `PageBeforePublishEventHandler` that rejects a publish with:

```json
{
  "code": "PUBLISH_VALIDATION_FAILED",
  "message": "Publish validation failed.",
  "data": {
    "issues": [
      {
        "validatorId": "forthQuote",
        "code": "FORTH_QUOTE_NOT_READY",
        "title": "Forth Quote",
        "message": "Forth Quote is not ready to publish.",
        "details": ["Please select a Plan."],
        "context": { "componentName": "Custom/PlanCalculator" }
      }
    ]
  }
}
```

reaches the admin as a failed `PublishPageUseCase` result: a `DomainError` with `error.code === "PUBLISH_VALIDATION_FAILED"` and `error.data.issues`, and the gateway's `GatewayError` as `error.reason`. Nothing needs registering for that.

### 1. Give it a type (module augmentation)

To get autocomplete and typed `data`, declare a domain error class with that code and add it to the use case's errors interface:

```ts
// src/admin/domain/PublishValidationFailedError.ts
import { BaseError } from "webiny/admin";

export interface PublishIssue {
  validatorId: string;
  code: string;
  title: string;
  message: string;
  details: string[];
  context: Record<string, unknown>;
}

export class PublishValidationFailedError extends BaseError<{ issues: PublishIssue[] }> {
  override readonly code = "PUBLISH_VALIDATION_FAILED" as const;

  constructor(issues: PublishIssue[]) {
    super({ message: "Publish validation failed.", data: { issues } });
  }
}

declare module "webiny/admin/website-builder/pages" {
  interface IPublishPageErrors {
    publishValidation: PublishValidationFailedError;
  }
}
```

After that, `PublishPageUseCase.Error` includes it, `"PUBLISH_VALIDATION_FAILED"` autocompletes in `result.error.is(…)`, and the narrowed error has typed `data.issues`. Without the augmentation, `result.error.is("PUBLISH_VALIDATION_FAILED")` still works and narrows to a `DomainError` with untyped `data`. Every exported use case exports its errors interface next to it for this (`ICreateFolderErrors` from `webiny/admin/aco`, `IPublishPageErrors` from `webiny/admin/website-builder/pages`, …).

### 2. Read it from the failed `Result`

When your own code calls the use case, the failed `Result` is all you need:

```ts
const result = await publishPage.execute({ id });
if (result.isFail()) {
  if (result.error.is("PUBLISH_VALIDATION_FAILED")) {
    result.error.data.issues.forEach(issue => console.log(issue.title, issue.details));
  } else {
    console.log(result.error.message);
  }
}
```

### 3. React while Webiny's own UI publishes (decorator)

Webiny's publish buttons call the same use case and show their own error toast. To also react to the error there, decorate the use case. The decorator returns the `Result` unchanged, so Webiny's UI behaves as before:

```ts
// src/admin/features/publishIssues/PublishPageWithIssues.ts
import { PublishPageUseCase } from "webiny/admin/website-builder/pages";
import { PublishIssuesStore } from "./abstractions.js"; // your own abstraction

class PublishPageWithIssuesImpl implements PublishPageUseCase.Interface {
  constructor(
    private issuesStore: PublishIssuesStore.Interface,
    private decoratee: PublishPageUseCase.Interface
  ) {}

  async execute(params: PublishPageUseCase.Params): PublishPageUseCase.Return {
    const result = await this.decoratee.execute(params);
    if (result.isFail() && result.error.is("PUBLISH_VALIDATION_FAILED")) {
      this.issuesStore.show(params.id, result.error.data.issues);
    }
    return result;
  }
}

export const PublishPageWithIssues = PublishPageUseCase.createDecorator({
  decorator: PublishPageWithIssuesImpl,
  dependencies: [PublishIssuesStore]
});
```

Register it with `container.registerDecorator(PublishPageWithIssues)` in your feature. This decorator covers single-page publishing only. Bulk publishing in the Pages list is a separate process: it runs `BulkPublishPagesByIdsUseCase`, which doesn't call `PublishPageUseCase` and doesn't publish `PageAfterPublishFailedEvent`. To react to failures in bulk runs, decorate `BulkPublishPagesByIdsUseCase` (exported from `webiny/admin/website-builder/pages`) and read the per-page `Result`s it returns. The bulk results dialog lists each failed page with its error.

## Reading Admin BuildParams

There are two ways to read build parameters on the Admin side:

### 1. Via `useBuildParams()` hook — in React hooks and components

```tsx
import { useBuildParams } from "webiny/admin/build-params";

const MyComponent = () => {
  const buildParams = useBuildParams();
  // Returns T | null — always handle null
  const dashboardUrl = buildParams.get<string>("DASHBOARD_URL");

  return dashboardUrl ? <a href={dashboardUrl}>Dashboard</a> : null;
};
```

### 2. Via `BuildParams` DI abstraction — in Presenters, Repositories, Gateways

When you need build params inside a DI-managed class (Presenter, Repository, etc.), inject `BuildParams` as a dependency:

```ts
import { BuildParams } from "webiny/admin/build-params";

class MyPresenterImpl implements MyPresenter.Interface {
  constructor(private buildParams: BuildParams.Interface) {}

  get vm() {
    const apiUrl = this.buildParams.get<string>("MY_API_URL");
    // ...
  }
}

export default MyPresenter.createImplementation({
  implementation: MyPresenterImpl,
  dependencies: [BuildParams]
});
```

> **Note:** `buildParams.get<T>()` returns `T | null` — always handle the null case.

> BuildParam _declarations_ (`<Admin.BuildParam>`) live in the top-level extension component — see the **webiny-full-stack-architect** skill.

## Domain Values (Value Objects)

**RULE:** a domain value with rules — an element id with a reserved prefix, a language with a fallback, a slot path, a key derived from other values — is a **value object** class, not a helper function (`isGlobalId(id)`, `toSlotKey(name)`, `getLanguageLabel(x)`) and not a rule repeated inline (`id.startsWith("$global:")`, `language ?? "default"`) in presenters, hooks or components.

```ts
// WRONG — the rule lives in helpers and is re-typed wherever it's needed
export const GLOBAL_PREFIX = "$global:";
export const isGlobalElementId = (id: string) => id.startsWith(GLOBAL_PREFIX);
export const toGlobalElementId = (name: string) => `${GLOBAL_PREFIX}${name}`;

// CORRECT — domain/GlobalElementId.ts
export class GlobalElementId {
  private static readonly PREFIX = "$global:";

  private constructor(private readonly id: string) {}

  static fromComponentName(name: string): GlobalElementId {
    return new GlobalElementId(`${GlobalElementId.PREFIX}${name}`);
  }

  static is(id: string): boolean {
    return id.startsWith(GlobalElementId.PREFIX);
  }

  get componentName(): string {
    return this.id.slice(GlobalElementId.PREFIX.length);
  }

  toString(): string {
    return this.id;
  }
}
```

**Rules:**

- Private constructor, named static factories (`from...`), named constants as `static readonly` members, query methods for every question callers ask, `toString()` for the raw value.
- Value objects are plain classes: no DI, no MobX, no React, no I/O. Presenters, use cases and mappers create and use them; components receive raw values from the view model.
- Gateways and GraphQL send and receive raw values. Convert to a value object in the repository/mapper or use case, and back with `toString()` at the gateway.
- An admin-only value lives in `admin/domain/`. A value the API also uses lives in `shared/` as one value object for both sides (see **webiny-full-stack-architect**) — never a second copy of the rule on the admin side.
- Full shape and examples: **webiny-api-architect** → "Value Objects for Domain Values".

---

## Core APIs

### `createAbstraction<T>(name: string)`

Creates a typed DI token for admin-side abstractions.

| Import  | `import { createAbstraction } from "webiny/admin"` |
| ------- | -------------------------------------------------- |
| Returns | `Abstraction<T>`                                   |

### `Result`, `BaseError`, `DomainError`, `GatewayError`, `unwrapGraphQLResponse`

| Import                                                 | Purpose                                                                                                                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `import { Result } from "webiny/admin"`                | What use cases and repositories return: `Result.ok(value)`, `Result.fail(error)`, `isOk()`, `isFail()`, `value`, `error`                                            |
| `import { BaseError } from "webiny/admin"`             | Base class of every error; `error.is(code)` narrows by code                                                                                                         |
| `import { DomainError } from "webiny/admin"`           | The generic domain error in every errors interface; `DomainError.from(error)` wraps what a gateway threw (same `code`, `message`, `data`; the original as `reason`) |
| `import { GatewayError } from "webiny/admin"`          | The only error a gateway throws; `GatewayError.from(error)` normalizes anything a gateway threw                                                                     |
| `import { unwrapGraphQLResponse } from "webiny/admin"` | Optional helper for GraphQL gateways: always returns `{ data, meta? }` (`meta` for a list envelope) or throws `GatewayError`                                        |

### `createFeature(def)`

Creates a feature definition for the admin runtime.

| Import                    | `import { createFeature } from "webiny/admin"`                   |
| ------------------------- | ---------------------------------------------------------------- |
| `def.name`                | Unique feature name (convention: `"AppName/FeatureName"`)        |
| `def.register(container)` | Called at startup with the DI `Container` instance               |
| `def.resolve(container)`  | **Required.** Resolves abstractions for `useFeature()` consumers |

## React Component Rules

1. **No `&&` conditional rendering** — never use `condition && (<Component />)` in JSX. For small one-two liners, use a ternary with explicit `: null`. For anything larger, extract to its own component file where the child decides whether to render.

**Bad** (never use `&&`):

```tsx
{
  delivery.responseStatus !== null && <Text size="sm">HTTP {delivery.responseStatus}</Text>;
}
```

**Good** (small inline ternary):

```tsx
{
  delivery.responseTime ? <Text size="sm">{delivery.responseTime}ms</Text> : null;
}
```

**Good** (larger block — own file, e.g., `ResponseStatus.tsx`):

```tsx
export const ResponseStatus = ({ presenter }: Props) => {
  const { vm } = presenter;
  if (vm.responseStatus === null) {
    return null;
  }
  return <Text size="sm">HTTP {vm.responseStatus}</Text>;
};
```

2. **One component per file** — every React component lives in its own file. No exceptions.

3. **React is a dumb view layer** — components read `presenter.vm` and call presenter methods. No business logic, no data fetching, no state derivation in components.

4. **Pass presenter to child components** — child components receive the full `presenter`, not split `vm` + `actions` props. The child reads what it needs from `presenter.vm`.

5. **Use `createReactiveComponent` for MobX-observed components** — never import `observer` from `mobx-react-lite` directly. Use `createReactiveComponent` from `webiny/admin` (extensions) or from `@webiny/app-admin` (core packages). The **only** exception is `@webiny/app-admin` itself, which is the source of the re-export.

**Bad:**

```tsx
import { observer } from "mobx-react-lite";
export const MyComponent = observer(({ presenter }: Props) => { ... });
```

**Good:**

```tsx
import { createReactiveComponent } from "webiny/admin";
export const MyComponent = createReactiveComponent(({ presenter }: Props) => { ... });
```

## Key Rules

1. **Abstractions first** — any new business logic MUST be encapsulated in `createAbstraction` + `createFeature`.
2. **Namespace convention** — every abstraction exports `namespace MyAbstraction { export type Interface = ...; }`.
3. **`resolve` is mandatory** — every `createFeature` (headless or presentation) MUST provide a `resolve` function. This is how `useFeature()` accesses resolved instances from DI.
4. **Headless vs Presentation** — business logic (use cases, repos, gateways) goes in `features/`; UI layer (presenters, hooks, components) goes in `presentation/`.
5. **Scoping** — use cases = transient (default), repositories/gateways = singleton (`.inSingletonScope()`).
6. **`useFeature` is the bridge** — presentation hooks call `useFeature(SomeFeature)` to get resolved exports, then wrap them for React consumption.
7. **Import extensions** — always use `.js` extensions in import paths (ESM).
8. **Value objects, not helpers** — a domain value with rules is a value object class (`admin/domain/`, or `shared/` when the API uses it too); its rules live only there.
9. **`Result`, not exceptions** — use cases and repositories return `Promise<Result<T, E>>`; gateways throw `GatewayError` only, and repositories wrap it with `DomainError.from(error)`; no `try/catch` around a use case; read errors with `error.is(code)`; a missing record fails with a NotFound error, never `Result.ok(null)`.

## Related Skills

- **webiny-admin-permissions** — Admin permission UI registration (Security.Permissions schema, custom UIs)
- **webiny-full-stack-architect** — Top-level component, shared domain layer, BuildParam declarations
- **webiny-dependency-injection** — The `createImplementation` DI pattern and injectable services
- **webiny-admin-ui-extensions** — Admin UI customization, decorators, theming, forms, and config
