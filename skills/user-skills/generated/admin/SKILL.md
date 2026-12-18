---
name: webiny-admin-catalog
description: >
  admin — 71 abstractions.
---

# admin

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. Use cases and repositories return `Promise<Result<T, E>>`: check `result.isFail()`, then narrow `result.error` with `result.error.is("<code>")`. Domain error classes use the backend's codes, and a missing record fails with its domain's NotFound error (never `Result.ok(null)`)
5. Gateways throw only `GatewayError` (GraphQL gateways use `unwrapGraphQLResponse`). Repositories wrap it with `Result.fail(DomainError.from(error))`, so errors interfaces end in `domain: DomainError` and the gateway's error is the `DomainError`'s `reason`. `Result`, `BaseError`, `DomainError`, `GatewayError` and `unwrapGraphQLResponse` come from `webiny/admin`
6. See the `webiny-admin-architect` skill for implementation patterns

## Abstractions

---

**Name:** `AdminConfig`
**Import:** `import { AdminConfig } from "webiny/admin"`
**Source:** `@webiny/app-admin/config/AdminConfig.tsx`

---

**Name:** `ApiRequestHeaders`
**Import:** `import { ApiRequestHeaders } from "webiny/admin"`
**Source:** `@webiny/app/features/apiRequestHeaders/index.ts`

---

**Name:** `ApiStreamClient`
**Import:** `import { ApiStreamClient } from "webiny/admin"`
**Source:** `@webiny/app/features/apiStreamClient/index.ts`

---

**Name:** `BaseError`
**Import:** `import { BaseError } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`

---

**Name:** `BuildParam`
**Import:** `import { BuildParam } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/buildParams/index.ts`

---

**Name:** `BuildParams`
**Import:** `import { BuildParams } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/buildParams/index.ts`

---

**Name:** `BulkActionButton`
**Import:** `import { BulkActionButton } from "webiny/admin"`
**Source:** `@webiny/app-admin/components/BulkActions/index.ts`

---

**Name:** `Command`
**Import:** `import { Command } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/commandPalette/index.ts`

---

**Name:** `CommandPalettePresenter`
**Import:** `import { CommandPalettePresenter } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/commandPalette/index.ts`

---

**Name:** `createAbstraction`
**Import:** `import { createAbstraction } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`

---

**Name:** `createFeature`
**Import:** `import { createFeature } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`

---

**Name:** `createProvider`
**Import:** `import { createProvider } from "webiny/admin"`
**Source:** `@webiny/app/core/createProvider.tsx`
**Description:** Creates a Higher Order Component which wraps the entire app content.
This is mostly useful for adding React Context providers.

---

**Name:** `createProviderPlugin`
**Import:** `import { createProviderPlugin } from "webiny/admin"`
**Source:** `@webiny/app/core/createProviderPlugin.tsx`
**Description:** Creates a component, which, when mounted, will register an app provider.
This is particularly useful for wrapping the entire app with custom React Context providers.
For more information, visit https://www.webiny.com/docs/admin-area/basics/framework.

---

**Name:** `createReactiveComponent`
**Import:** `import { createReactiveComponent } from "webiny/admin"`
**Source:** `@webiny/app-admin/index.ts`

---

**Name:** `DevToolsSection`
**Import:** `import { DevToolsSection } from "webiny/admin"`
**Source:** `@webiny/app-admin/components/index.ts`
**Description:** Registers a named section in the Webiny DevTools extension.
Renders nothing — purely a data registration side-effect.

When the component unmounts (e.g., route change), the section
is automatically removed from DevTools.

---

**Name:** `DiContainerProvider`
**Import:** `import { DiContainerProvider } from "webiny/admin"`
**Source:** `@webiny/app/shared/di/DiContainerProvider.tsx`

---

**Name:** `DomainError`
**Import:** `import { DomainError } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`

---

**Name:** `DomainErrorData`
**Kind:** type
**Import:** `import type { DomainErrorData } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`

---

**Name:** `DomainErrorInput`
**Kind:** type
**Import:** `import type { DomainErrorInput } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`

---

**Name:** `FormModelFactory`
**Import:** `import { FormModelFactory } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/formModel/abstractions.ts`

---

**Name:** `FrontendDomain`
**Import:** `import { FrontendDomain } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/shared/FrontendDomain.ts`
**Description:** The domain the frontend is served from. It is loaded into preview iframes, so it has to be an
http(s) URL. An empty value is allowed and means "use the default domain".

---

**Name:** `FrontendPermissions`
**Import:** `import { FrontendPermissions } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/features/permissions/abstractions.ts`

---

**Name:** `FrontendSettingsNotAuthorizedError`
**Import:** `import { FrontendSettingsNotAuthorizedError } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/domain/errors.ts`

---

**Name:** `GatewayError`
**Import:** `import { GatewayError } from "webiny/admin"`
**Source:** `@webiny/app/errors/index.ts`

---

**Name:** `GatewayErrorData`
**Kind:** type
**Import:** `import type { GatewayErrorData } from "webiny/admin"`
**Source:** `@webiny/app/errors/index.ts`

---

**Name:** `GatewayErrorInput`
**Kind:** type
**Import:** `import type { GatewayErrorInput } from "webiny/admin"`
**Source:** `@webiny/app/errors/index.ts`

---

**Name:** `GetFrontendSettingsGateway`
**Import:** `import { GetFrontendSettingsGateway } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/features/getSettings/abstractions.ts`

---

**Name:** `GetFrontendSettingsUseCase`
**Import:** `import { GetFrontendSettingsUseCase } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/features/getSettings/abstractions.ts`

---

**Name:** `GraphQLResponseEnvelope`
**Kind:** type
**Import:** `import type { GraphQLResponseEnvelope } from "webiny/admin"`
**Source:** `@webiny/app/features/graphqlClient/index.ts`
**Description:** The `{ data, error }` envelope a Webiny GraphQL operation answers with. A list operation's
envelope also has `meta` (cursor, hasMoreItems, totalCount) next to `data`.

---

**Name:** `GraphQLResponseEnvelopeError`
**Kind:** type
**Import:** `import type { GraphQLResponseEnvelopeError } from "webiny/admin"`
**Source:** `@webiny/app/features/graphqlClient/index.ts`

---

**Name:** `IDataSource`
**Kind:** type
**Import:** `import type { IDataSource } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/abstractions.ts`

---

**Name:** `IDataSourceMeta`
**Kind:** type
**Import:** `import type { IDataSourceMeta } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/abstractions.ts`

---

**Name:** `IDataSourceQuery`
**Kind:** type
**Import:** `import type { IDataSourceQuery } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/abstractions.ts`

---

**Name:** `IDataSourceResult`
**Kind:** type
**Import:** `import type { IDataSourceResult } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/abstractions.ts`

---

**Name:** `IFrontendSettings`
**Kind:** type
**Import:** `import type { IFrontendSettings } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/shared/types.ts`

---

**Name:** `IGetFrontendSettingsErrors`
**Kind:** type
**Import:** `import type { IGetFrontendSettingsErrors } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/features/getSettings/abstractions.ts`

---

**Name:** `IListCache`
**Kind:** type
**Import:** `import type { IListCache } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/listCache/index.ts`

---

**Name:** `IListCacheItemUpdater`
**Kind:** type
**Import:** `import type { IListCacheItemUpdater } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/listCache/index.ts`

---

**Name:** `IListCachePredicate`
**Kind:** type
**Import:** `import type { IListCachePredicate } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/listCache/index.ts`

---

**Name:** `IListPresenter`
**Kind:** type
**Import:** `import type { IListPresenter } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/abstractions.ts`

---

**Name:** `IListPresenterConfig`
**Kind:** type
**Import:** `import type { IListPresenterConfig } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/abstractions.ts`

---

**Name:** `IListViewModel`
**Kind:** type
**Import:** `import type { IListViewModel } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/abstractions.ts`

---

**Name:** `InvalidFrontendDomainError`
**Import:** `import { InvalidFrontendDomainError } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/domain/errors.ts`

---

**Name:** `IStarterKit`
**Kind:** type
**Import:** `import type { IStarterKit } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/shared/types.ts`

---

**Name:** `IUpdateFrontendSettingsErrors`
**Kind:** type
**Import:** `import type { IUpdateFrontendSettingsErrors } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/features/updateSettings/abstractions.ts`

---

**Name:** `LexicalContext`
**Import:** `import { LexicalContext } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/tools/index.ts`

---

**Name:** `ListCache`
**Import:** `import { ListCache } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/listCache/index.ts`

---

**Name:** `ListPresenter`
**Import:** `import { ListPresenter } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/index.ts`

---

**Name:** `ListPresenterFeature`
**Import:** `import { ListPresenterFeature } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/listPresenter/index.ts`

---

**Name:** `MainGraphQLClient`
**Import:** `import { MainGraphQLClient } from "webiny/admin"`
**Source:** `@webiny/app/features/mainGraphQLClient/index.ts`

---

**Name:** `NetworkErrorEventHandler`
**Import:** `import { NetworkErrorEventHandler } from "webiny/admin"`
**Source:** `@webiny/app/errors/index.ts`

---

**Name:** `Notifications`
**Import:** `import { Notifications } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/notifications/abstractions.ts`

---

**Name:** `Plugin`
**Import:** `import { Plugin } from "webiny/admin"`
**Source:** `@webiny/app/core/Plugin.tsx`

---

**Name:** `PreviewDomainMenu`
**Import:** `import { PreviewDomainMenu } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/presentation/PreviewDomainMenu.tsx`
**Description:** Globe button with a menu to set or reset the current user's preview domain override.

---

**Name:** `Provider`
**Import:** `import { Provider } from "webiny/admin"`
**Source:** `@webiny/app/core/Provider.tsx`
**Description:** Register a new React context provider.

---

**Name:** `readServerSentEvents`
**Import:** `import { readServerSentEvents } from "webiny/admin"`
**Source:** `@webiny/app/features/apiStreamClient/index.ts`
**Description:** Read a `text/event-stream` response as a sequence of parsed JSON events.

Written against `Response.body` rather than `EventSource` on purpose: `EventSource` can only issue
GET requests and cannot set an `Authorization` header, both of which the API requires.

Only the `data:` field is interpreted — enough for Webiny's streaming routes, which frame one JSON
object per record. Comment lines (`:` heartbeats), `event:`, `id:` and `retry:` are ignored.

---

**Name:** `RegisterFeature`
**Import:** `import { RegisterFeature } from "webiny/admin"`
**Source:** `@webiny/app-admin/components/RegisterFeature.tsx`

---

**Name:** `Result`
**Import:** `import { Result } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`
**Description:** A container type that represents either a successful result (`ok`) or a failure (`fail`).
Inspired by functional programming constructs like `Either` or `Result` in other languages.

---

**Name:** `ResultAsync`
**Import:** `import { ResultAsync } from "webiny/admin"`
**Source:** `@webiny/feature/admin/index.ts`

---

**Name:** `Routes`
**Import:** `import { Routes } from "webiny/admin"`
**Source:** `@webiny/app-admin/routes.ts`

---

**Name:** `Tool`
**Import:** `import { Tool } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/tools/index.ts`

---

**Name:** `ToolPipelineRunner`
**Import:** `import { ToolPipelineRunner } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/tools/index.ts`

---

**Name:** `ToolsFeature`
**Import:** `import { ToolsFeature } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/tools/index.ts`

---

**Name:** `unwrapGraphQLResponse`
**Import:** `import { unwrapGraphQLResponse } from "webiny/admin"`
**Source:** `@webiny/app/features/graphqlClient/index.ts`
**Description:** Runs a GraphQL gateway's call and normalizes its outcome: returns the envelope's `data`, or
throws a `GatewayError`. It saves a gateway the envelope check, the try/catch and building the
error. Using it is optional: a gateway may do the same by hand, as long as it only throws
`GatewayError`.

- A `GatewayError` the callback throws is rethrown unchanged.
- Anything else the callback throws becomes a `GatewayError`: the first GraphQL error's message
  and `extensions.code` when it carries GraphQL `errors` as its `cause`, otherwise its own
  `code`, `message` and `data` (for example a non-200 response's `{ code, message }`), and
  `"Core/Error/Unknown"` when it has no code.
- An envelope with an `error` becomes a `GatewayError` with exactly the envelope's `code`,
  `message` and `data`.
- Otherwise it returns `{ data, meta? }`: `data` as the envelope has it, `null` included, and
  `meta` when the envelope has one (a list operation's pagination), typed from the envelope's
  `meta`. Every call reads its result the same way: `const { data } = await ...`, or
  `const { data, meta } = await ...` for a list. Turning `null` data into a NotFound error is the
  repository's job, because only it knows which one applies.

It doesn't read or map codes.

---

**Name:** `UpdateFrontendSettingsGateway`
**Import:** `import { UpdateFrontendSettingsGateway } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/features/updateSettings/abstractions.ts`

---

**Name:** `UpdateFrontendSettingsUseCase`
**Import:** `import { UpdateFrontendSettingsUseCase } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/features/updateSettings/abstractions.ts`

---

**Name:** `useBuildParams`
**Import:** `import { useBuildParams } from "webiny/admin"`
**Source:** `@webiny/app-admin/presentation/buildParams/useBuildParams.ts`

---

**Name:** `useBulkActionDialog`
**Import:** `import { useBulkActionDialog } from "webiny/admin"`
**Source:** `@webiny/app-admin/components/BulkActions/index.ts`

---

**Name:** `useFeature`
**Import:** `import { useFeature } from "webiny/admin"`
**Source:** `@webiny/app/shared/di/useFeature.ts`

---

**Name:** `usePreviewDomain`
**Import:** `import { usePreviewDomain } from "webiny/admin"`
**Source:** `@webiny/frontend-settings/admin/usePreviewDomain.ts`
**Description:** Resolves the domain used to preview pages and entries.

A per-user override (stored in local storage) wins over the Frontend Domain setting.
Until the settings are loaded, `previewDomain` is an empty string, so consumers can
wait instead of loading a placeholder domain first.

---

**Name:** `WebinySdk`
**Import:** `import { WebinySdk } from "webiny/admin"`
**Source:** `@webiny/app-admin/features/webinySdk/abstractions.ts`

---
