# Core Features Reference

This document provides the correct import paths and type definitions for commonly used features in the Webiny backend codebase (packages named with `api-*`).

**How to use this document:**

1. Find the feature you need to use
2. Copy the exact import path
3. Read the linked TypeScript file to see the complete interface and available methods

---

## Core Features

### TenantContext

- **Import:** `import { TenantContext } from "@webiny/api-core/features/TenantContext"`
- **Interface Type:** See `packages/api-core/src/features/TenantContext/abstractions.ts`
- **Usage:** Access current tenant information

### TenantScopes

- **Import:** `import { TenantScopes, TenantScope } from "@webiny/api-core/exports/api/tenancy.js"` (public: `webiny/api/tenancy`)
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantScopes/abstractions.ts`
- **Usage:** Run work in another tenant's scope: `withTenant(tenant, cb, { storage?, allowDisabled? })`, `withRootTenant(cb)`, `withEachTenant(tenants, cb)`. Resolve that tenant's services from the `TenantScope` the callback gets. Request-level; resolve it from any container of the request. A disabled tenant is refused unless `allowDisabled` is set, which is for work on its data (copying it, finding its users): never pass a changed copy of its record.
- **Storage routing:** each scope runs on one storage, `scope.storage`: the one the tenant's core `settings.storage` names. Root always runs on the default storage. `opts.storage` overrides it; scopes are cached per tenant and storage. An undeclared storage throws `TenantStorageNotConfiguredError` before any connection opens. A record with no storage means the main storage; in a project without one, it throws `TenantStorageNotRecordedError`.
- **Every request starts in root's scope.** Root's scope is built from the id `root` on the default storage, with no read before it. The request reads the requested tenant's record there, then builds that tenant's scope. A request to root builds one scope, to a sub-tenant two.
- **Root is the catalog.** Tenant records (at every level), the global key-value store and every Tenant Manager entry are root's data. In a scope on another storage, the tenancy storage operations and `GlobalKeyValueStore` delegate to root's scope (`features/tenancy/RootScope/`). So does the websockets' `ConnectionRegistry`. A feature with such data asks `ScopeStorage.of(container).isDefault()` (`@webiny/api-core/features/tenancy/TenantScopes/index.js`) when it registers, and registers an implementation that goes through `withRootTenant` when it isn't.

### TenantStorages / TenantStorageBackend

- **Import:** `import { TenantStorages, TenantStorageBackend, createDefaultTenantStorageBackend } from "@webiny/api-core/exports/api/tenancy.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantStorages/abstractions.ts`
- **Usage:** `TenantStorages` (root container) lists the declared storages (`id`, `label`, `type`, `retired`, `isDefault`), default first, and returns each one's backend. It is the one place that says which storage is the default (`getDefault()`, `isDefault(id)`) and which one a tenant runs on (`forTenant(tenant)`). An id never implies it: a main storage's is `default`, but a tenant storage can be the default one too. A `TenantStorageBackend` (one per storage id, root container) has `registerScope(container)`: it registers that storage's features (core, CMS, ACO, audit logs; on the default storage also the websocket connections) into a tenant scope, on the connection the root holds for it. The default backend registers every `RequestStorage` of the root, so a composition with no extra storage works unchanged.
- **Where they're built:** SQL storages in `api-core-sql` (`sqlTenantStorage.ts`), Postgres ones in `api-storage-pg` (`createPgTenantStorages`) and, on AWS, `api-composition-aws-pg` (`createAwsPgTenantStorages`). A standalone server reads the declared storages from the `WEBINY_TENANT_STORAGES` env var. On AWS the deploy keeps the list in a Secrets Manager secret, and every API function reads it once at cold start, by the ARN and version in `WEBINY_TENANT_STORAGES_SECRET_ARN` and `WEBINY_TENANT_STORAGES_SECRET_VERSION`; an inline `WEBINY_TENANT_STORAGES` wins. One connection pool per storage per process; Postgres CMS caches are keyed by connection.
- **Rule:** never register storage-specific code in the root container. `resolveAll`, decorators and event handlers also return the root's registrations, so it would run in scopes on every storage.

### TenantStorageReadiness

- **Import:** `import { TenantStorageReadiness, TenantStorageNotReadyError } from "@webiny/api-core/exports/api/tenancy.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantStorageReadiness/abstractions.ts`
- **Usage:** `check()` returns `Result<void, TenantStorageNotReadyError>`: the scope's storage is reachable and its schema set up. Registered in a scope by its storage (SQL: `SqlTenantStorageReadiness`); a storage with nothing to check registers none. `InstallTenantUseCase` checks it in the new tenant's scope before any `AppInstaller` runs.

### ChangeTenantStorageUseCase

- **Import:** `import { ChangeTenantStorageUseCase } from "@webiny/api-core/features/tenancy/ChangeTenantStorage/index.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/ChangeTenantStorage/abstractions.ts`
- **Usage:** `execute({ tenantId, storage })` writes another storage to the tenant's record, which decides where it runs from the next request. It copies nothing and checks neither the caller nor the storage: the Tenant Manager's move does. `UpdateTenantUseCase` always keeps the recorded storage.

### TenantCopier

- **Import:** `import { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantCopy/abstractions.ts`
- **Usage:** `copy({ tenant, source, target, copyId, from?, beforeChange?, afterBatch? })` copies all of a tenant's data to another storage, compares the content of every record there with what was copied, and then brings users, roles, teams, API keys and logins up to date once more. Resolve it in root's scope. It checks for conflicts before it writes, and replaces an earlier copy. `copyId` is the same for everything one move does: once a copy with another id has started, an earlier one can't write any more. `afterBatch` gets a checkpoint (plain JSON) to save, and can answer `"stop"`; `from` continues there in any process. `beforeChange` runs before every change to the target, and ends the copy by throwing. The tenant's record stays as it is.
- **Storages:** they register a `TenantDataReader` (to be a source) and a `TenantDataWriter` (to be a target) per kind of data. On Postgres, a writer extends `PgTenantDataWriter` (`@webiny/api-core-sql`), which has the rules of a move and notes a fingerprint of every record it writes, in the same transaction.

### TenantCatchUp

- **Import:** `import { TenantCatchUp } from "@webiny/api-core/features/tenancy/TenantCopy/index.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantCopy/abstractions.ts`
- **Usage:** After a tenant was switched, `runRound({ tenant, source, target, copyId, from?, beforeChange?, afterBatch? })` reads all of its data on the old storage and carries over what was added, changed or deleted there since the copy or the round before. It works by comparing with the fingerprints, so it doesn't matter who wrote the change. It only changes a record that the new storage still has as the move wrote it. One that was changed on both keeps the new storage's version and is in the report's `conflicts`. So is a group or model whose slug or API name another one on the new storage has, an entry whose folder or model was deleted there, and a folder that would end up inside itself, because each storage moved one of two folders into the other. Folders that only look like that, because they were moved between two reads, are read again in the same round, with what is in them. At the end of a round, a writer's `followUp` brings what depends on the changes up to date, also in records that were added on the new storage: the search rows of changed models, and the paths of folders inside renamed or moved ones. It refuses to run unless the tenant runs on `target`, on the data of the copy with `copyId`. `finish({ tenant, target, copyId })` ends the move and deletes the fingerprints. `TenantCatchUpRounds` repeats it.

### TenantCatchUpRounds

- **Import:** `import { TenantCatchUpRounds } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantCatchUpRounds/abstractions.ts`
- **Usage:** Repeats `TenantCatchUp` rounds until the new storage has everything. Call `begin({ tenantId, copyId, source, target })` right before `ChangeTenantStorageUseCase`, and then `run({ tenant, copyId, afterBatch? })` in root's scope until it answers `finished`: after `waiting` once its `seconds` have passed, after `paused` at once. The Tenant Manager's move does both. The last round is one that started at least 16 minutes after the first, while no run was active on the old storage, and added, changed and deleted nothing.
- **What waits:** root's global key-value store has the progress of each tenant that catches up (`CatchUpProgressRepository`). `MovedTaskGate` (`@webiny/background-tasks`) reads it before every run of a task: one that exists on the old storage waits until a round that started after its last run has finished. So does one that only the new storage has, unless it was created after the first round had started (the tenant surely ran on the new storage by then): the old storage can have finished and deleted it. A wait isn't an iteration. `MovedActionGate` (`@webiny/api-scheduler`) keeps a scheduled action waiting until the first round has finished, or until a later one brings what the old storage did with it since: scheduled, rescheduled, canceled or ran it. It goes by when each storage last saved the action, so one that was changed on the new storage doesn't wait.
- **Hosts:** register a `TenantStorageRuns` where nothing ends work after a while, as Lambda does. The standalone server answers from its task claims, which say on which storage a run works.
- **A task's saved place:** a place in a list is true only on the storage it was made on, because storages sort differently. Save the storage with it and start over on another one, as `ModelSyncPlace` does (`@webiny/api-headless-cms`).

### TenantMovePreparation

- **Import:** `import { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantMovePreparation/abstractions.ts`
- **Usage:** Register an implementation when root has records about a tenant's data that are filled in later, by asking the storage the tenant runs on. `prepare({ tenant, after })` does one short part of that work before the tenant is copied, and answers with the `next` place. Core adds the tenant's users to root's map of users, and `@webiny/self-hosted-auth` its logins.

### TenantStorageVisitor

- **Import:** `import { TenantStorageVisitor } from "@webiny/api-core/features/tenancy/TenantStorageVisitor/index.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/TenantStorageVisitor/abstractions.ts`
- **Usage:** `visit((scope, tenants) => ..., { filter?, answerWithinMs? })` asks every storage with installed tenants once, the default first, for data that isn't looked up by tenant. `tenants` are the ones that run on the storage now, disabled ones included, so rows a moved tenant left behind don't count. Returns a `Result` of a `StorageVisitResult` (`domain/tenancy`): the `answers`, and the `failures` by storage id, because one storage that fails doesn't stop the others. `unplaced` has an error for each tenant that is on no storage of this deploy, `errors` is all of them, and `hasNoTenants(storageId)` tells an empty storage from one that failed or was filtered out. With `answerWithinMs` it asks the storages at the same time and counts a slower one as failed: use it when somebody waits for the answer, as at sign-in. Rare lookups only: it lists every tenant.

### ListTenantsUseCase / TenantPath (tenant hierarchy)

- **Import:** `import { ListTenantsUseCase, TenantPath } from "@webiny/api-core/exports/api/tenancy.js"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/ListTenants/abstractions.ts` and `packages/api-core/src/features/tenancy/shared/TenantPath.ts`
- **Usage:** A tenant's `parent` is the tenant that created it, and its `path` is its ancestors and itself, root first (`root/A/A1`). Both are set once by `CreateTenantUseCase` and never change. `ListTenantsUseCase.execute()` returns every tenant; `{ parent }` its direct children; `{ parent, descendants: true }` all its descendants. `TenantPath.isDescendantOf()` answers "is Y below X" with no query. New tenant ids may not contain `/` or `#`.
- **Storage:** DynamoDB keys the catalog by `GSI1_SK = T#{parent's path, / as #}#{createdOn}`, so descendants are one `begins_with` query and first-level tenants keep their pre-path keys. SQL has a `path` column and escapes `%`, `_` and `\` in the `LIKE` prefix. A record without `path` reads as `root` or `root/{id}` (`TenantPath.fromStored`).

### IdentityContext

- **Import:** `import { IdentityContext } from "@webiny/api-core/features/IdentityContext"`
- **Interface Type:** See `packages/api-core/src/features/IdentityContext/abstractions.ts`
- **Usage:** Access current user identity and permissions

### ResolveIdentityTenantsUseCase / FindUserRecordsUseCase (a person's tenants)

- **Import:** `import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js"` (public: `webiny/api/security`), `import { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js"`
- **Interface Type:** See `packages/api-core/src/features/security/ResolveIdentityTenants/abstractions.ts` and `packages/api-core/src/features/users/FindUserRecords/abstractions.ts`
- **Usage:** Each tenant's user records are on its own storage. Root keeps a map of which tenants a user is in (`UserTenantsRepository`, ids only, in the global key-value store), and `AdminUsersRepository` updates it on every create and delete. `ResolveIdentityTenantsUseCase` lists a person's tenants from the map; storages that weren't asked for the user yet are asked first, for 2 seconds at most, and count as asked only when none of them failed. `FindUserRecordsUseCase` always asks every storage and fails when one can't answer: use it before anything that depends on "this person has no other tenant".
- **Rule:** never create or delete a user through `AdminUsersStorageOperations`: the map wouldn't know.

### LoginDirectory (self-hosted auth)

- **Import:** `import { LoginDirectory } from "@webiny/self-hosted-auth/api/features/LoginDirectory/index.js"`
- **Interface Type:** See `packages/self-hosted-auth/src/api/features/LoginDirectory/abstractions.ts`
- **Usage:** `find(email)` returns the login and its tenant when only the email is known, read from the storage the tenant runs on now. `inTenantOf(login, cb)` runs in that tenant's scope. `reserve`, `hold`, `claim` and `release` keep an email to one tenant across all storages (`reserve` and `hold` for a few minutes, `claim` for good once the login is saved): `CreateAdminUserUseCase`, `SetPasswordUseCase` and `DeleteCredentialUseCase` call them. Root's map holds a hash of the email and a tenant id. `CredentialsRepository` sees the current storage only. Password reset codes are always on root's storage.
- **Storage packages** also implement `ListTenantLoginsStorageOperation`, with which a background task (`AddExistingLoginsTask`) adds the logins from before the map to it, once per storage. The first lookup of an email that isn't in the map starts it. Until it's done, `ExistingLoginFinder` looks such an email up on the storages that aren't finished, so nobody waits for the task.

### EventPublisher

- **Import:** `import { EventPublisher } from "@webiny/api-core/features/EventPublisher"`
- **Interface Type:** See `packages/api-core/src/event-publisher/abstractions.ts`
- **Usage:** Publish domain events

### WcpContext

- **Import:** `import { WcpContext } from "@webiny/api-core/features/WcpContext"`
- **Interface Type:** See `packages/api-core/src/features/WcpContext/abstractions.ts`
- **Usage:** WCP (Webiny Control Panel) integration for seats/tenants management

### GetSettings

- **Import:** `import { GetSettings } from "@webiny/api-core/features/settings/GetSettings"`
- **Interface Type:** See `packages/api-core/src/features/settings/GetSettings/abstractions.ts`
- **Usage:** Retrieve settings records by name

### UpdateSettings

- **Import:** `import { UpdateSettings } from "@webiny/api-core/features/settings/UpdateSettings"`
- **Interface Type:** See `packages/api-core/src/features/settings/UpdateSettings/abstractions.ts`
- **Usage:** Create or update settings records

### Ai

- **Import:** `import { Ai } from "@webiny/api-core/features/ai/index.js"`
- **Interface Type:** See `packages/api-core/src/features/ai/abstractions.ts`
- **Usage:** Generate text and stream text using registered AI providers. Model format: `"provider/modelId"` (e.g. `"anthropic/claude-3-5-sonnet-20241022"`, `"openai/gpt-4o"`). Providers: `anthropic` (env: `WEBINY_API_ANTHROPIC_API_KEY`), `openai` (env: `WEBINY_API_OPENAI_API_KEY`). Must register `AiFeature` from `@webiny/api-core/features/ai/index.js`.

### AiGateway

- **Import:** `import { AiGateway } from "@webiny/api-core/features/ai/index.js"`
- **Interface Type:** See `packages/api-core/src/features/ai/abstractions.ts`
- **Usage:** Routes `"provider/modelId"` strings to registered providers. Used internally by `Ai`.

### TaskDefinition

- **Import:** `import { TaskDefinition, TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js"`
- **Interface Type:** See `packages/api-core/src/features/task/TaskDefinition/abstractions.ts`
- **Usage:** Define background tasks as a PAIR, in one file. A `TaskHandler` implementation holds `run`, the lifecycle hooks and all the dependencies; a `TaskDefinition` implementation holds the metadata (`id`, `title`, `maxIterations`, `selfCleanup`, …), declares NO dependencies, and names the handler via `handler`. Only the definition is registered: `container.register(MyTaskDefinition)`. Looking a task up by id builds every registered definition, so keeping them dependency-free is the point; the runner resolves the one handler it needs. `run` receives `{ input, controller, definition }`, where `controller` provides `response.done/error/aborted/continue` and `runtime.isAborted/isCloseToTimeout`, and `definition` is the task's own metadata (useful in a `TaskHandler` decorator, which wraps every task).

### TaskService (high-level — trigger/abort)

- **Import:** `import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js"`
- **Interface Type:** See `packages/api-core/src/features/task/TaskService/abstractions.ts`
- **Usage:** Trigger and abort background tasks. Call `taskService.trigger({ definition: "taskId", input: {...} })`. Inject as DI dependency via `TaskService`.

### TaskService (transport — send/fetch)

- **Import:** `import { TaskService } from "@webiny/background-tasks/api/domain/TaskService.js"`
- **Interface Type:** See `packages/background-tasks/src/api/domain/TaskService.ts`
- **Usage:** Low-level transport abstraction (`send` + `fetch`). Implemented by `StepFunctionService` (AWS) and `InProcessTaskService` (standalone, which hands the task to a root `TaskLoop` that dispatches one `BackgroundTaskEvent` per iteration). Registered by `BackgroundTasksAwsFeature` or `BackgroundTasksStandaloneFeature`. Namespace types: `TaskService.Interface`, `.SendTaskParams`, `.Task`.

### Timer

- **Import:** `import { Timer } from "@webiny/background-tasks/api"`
- **Interface Type:** See `packages/background-tasks/src/api/abstractions/Timer.ts`
- **Usage:** Interface for task execution timeout tracking. Methods: `getRemainingMilliseconds()`, `getRemainingSeconds()`. Implemented by `LambdaTimer` (AWS, wraps Lambda context) and `ProcessTimer` (server, `process.hrtime` with 24h default). Use `Timer.Interface` as the type.

### BackgroundTasksAwsFeature

- **Import:** `import { BackgroundTasksAwsFeature } from "@webiny/background-tasks-aws"`
- **Interface Type:** See `packages/background-tasks-aws/src/BackgroundTasksAwsFeature.ts`
- **Usage:** Registers AWS background task transport (Step Functions + Lambda handler). Call `BackgroundTasksAwsFeature.register(container)` alongside `BackgroundTasksFeature`.

### BackgroundTasksStandaloneFeature

- **Import:** `import { BackgroundTasksStandaloneFeature } from "@webiny/background-tasks-standalone"`
- **Interface Type:** See `packages/background-tasks-standalone/src/BackgroundTasksStandaloneFeature.ts`
- **Usage:** Registers Node server background task transport (worker thread orchestrator + HTTP route). Call `BackgroundTasksStandaloneFeature.register(container)` alongside `BackgroundTasksFeature`. Uses runtime-generated token for route auth (single-process only).

### ConnectionRegistry

- **Import:** `import { ConnectionRegistry } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/features/ConnectionRegistry/abstractions.ts`
- **Usage:** DI abstraction for websocket connection storage. Namespace types: `ConnectionRegistry.Interface`, `.Identity`, `.Data`, `.RegisterParams`, `.UnregisterParams`. DDB implementation in `@webiny/api-websockets-aws/ddb/index.js`, SQL in `@webiny/api-websockets-sql`.
- **Every tenant's connections are in root's storage.** In a scope on another storage, `WebsocketsFeature` registers `RootScopeConnectionRegistry`, which runs each call in root's scope. So a tenant on an extra storage gets its messages, and pages stay connected when their tenant moves to another storage. Extra storages have no connections table. A connection's `identity` has the `id` only, no name or type, so nothing else about a person leaves their tenant's storage. The registry answers about all tenants: to read the current tenant's connections, use `WebsocketsListConnectionsUseCase`.

### WebsocketsListConnectionsUseCase

- **Import:** `import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/features/ListConnections/abstractions.ts`
- **Usage:** List active WebSocket connections. Namespace types: `.Interface`, `.Params`, `.ParamsWhere`, `.RegistryData`. Call `.execute({ where: { identityId } })` to filter. Returns `Result<ConnectionRegistry.Data[], WebsocketsError>`. Returns the current tenant's connections only, whatever the filter. For another tenant, resolve it from that tenant's scope inside `TenantScopes.withTenant()`. On AWS, leaves out connections older than 3 hours (`WebsocketsAwsFeature`): API Gateway closes them after 2, so their rows are leftovers. Elsewhere a connection is listed however long it has been open.

### WebsocketsSendToIdentityUseCase

- **Import:** `import { WebsocketsSendToIdentityUseCase } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/features/SendToIdentity/abstractions.ts`
- **Usage:** Send a message to all of an identity's connections in the current tenant. Namespace types: `.Interface`, `.Identity`, `.Data<T>`. Call `.execute({ id: userId }, { action, data })`. Make optional with `[WebsocketsSendToIdentityUseCase, { optional: true }]`.

### WebsocketsSendToTenantUseCase

- **Import:** `import { WebsocketsSendToTenantUseCase } from "@webiny/api-core/features/websockets/index.js"`
- **Interface Type:** See `packages/api-core/src/features/websockets/SendToTenant/abstractions.ts`
- **Usage:** Send a message to every open page of the current tenant, whoever has it open. Namespace types: `.Interface`, `.Data<T>`, `.Error`. Call `.execute({ action, data })`. For another tenant, resolve it from that tenant's scope inside `TenantScopes.withTenant()`. The receivers' permissions aren't checked, so a message should only say that something changed, and the page then reads it from the API. Without websockets it does nothing. Internal: it isn't exported from `webiny/api`.

### WebsocketsSendToConnectionsUseCase

- **Import:** `import { WebsocketsSendToConnectionsUseCase } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/features/SendToConnections/abstractions.ts`
- **Usage:** Send a message to specific connections. Namespace types: `.Interface`, `.Connection`, `.Data<T>`. Call `.execute(connections, { action, data })`.

### WebsocketsDisconnectUseCase

- **Import:** `import { WebsocketsDisconnectUseCase } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/features/Disconnect/abstractions.ts`
- **Usage:** Disconnect WebSocket connections. Namespace types: `.Interface`, `.Params`. Call `.execute({ where: { identityId } }, notify?)` to disconnect by filter.

### WebsocketsTransport

- **Import:** `import { WebsocketsTransport } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/transport/abstractions/WebsocketsTransport.ts`
- **Usage:** DI abstraction for the WebSocket transport layer. Namespace types: `.Interface`, `.SendConnection`, `.DisconnectConnection`, `.SendData<T>`. NullWebsocketsTransport registered by default; AWS and server packages override.

### WebsocketsResponse

- **Import:** `import { WebsocketsResponse } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/response/abstractions/WebsocketsResponse.ts`
- **Usage:** DI abstraction for websocket response formatting. Namespace types: `.Interface`, `.OkParams`, `.OkResult`, `.ErrorParams`, `.ErrorResult`, `.ErrorResultError`. Default implementation auto-registered.

### WebsocketsEventValidator

- **Import:** `import { WebsocketsEventValidator } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/validator/abstractions/WebsocketsEventValidator.ts`
- **Usage:** DI abstraction for event validation. Namespace types: `.Interface`. AWS and server packages provide implementations.

### WebsocketsRunner

- **Import:** `import { WebsocketsRunner } from "@webiny/api-websockets/exports/api.js"`
- **Interface Type:** See `packages/api-websockets/src/runner/WebsocketsRunner.ts`
- **Usage:** Processes websocket events through route plugins. Namespace types: `.Event<T>`, `.EventData`, `.EventContext`, `.EventType`, `.Route`, `.Response`.

### WebsocketsServerAdapter

- **Import:** `import { WebsocketsServerAdapter } from "@webiny/api-websockets-standalone"`
- **Interface Type:** See `packages/api-websockets-standalone/src/abstractions.ts`
- **Usage:** DI abstraction wrapping the WebSocket library. Default implementation uses Node built-in `ws`. Namespace types: `WebsocketsServerAdapter.Interface<TSocket>`. Swap to use a different WS library (uWebSockets, etc.) via `WebsocketsServerAdapter.createImplementation(...)`.

### WebsocketsUpgradeHandler

- **Import:** `import { WebsocketsUpgradeHandler } from "@webiny/api-websockets-standalone"`
- **Interface Type:** See `packages/api-websockets-standalone/src/abstractions.ts`
- **Usage:** Pre-connection filtering during HTTP upgrade (CORS, rate limiting, IP allowlists). Default accepts all. Namespace types: `WebsocketsUpgradeHandler.Interface`, `.Decision`. Swap via `WebsocketsUpgradeHandler.createImplementation(...)`.

### WebsocketsConnectionManager

- **Import:** `import { WebsocketsConnectionManager } from "@webiny/api-websockets-standalone"`
- **Interface Type:** See `packages/api-websockets-standalone/src/abstractions.ts`
- **Usage:** Manages local socket map, syncs with SQL connection registry, handles heartbeat/TTL updates. Namespace types: `WebsocketsConnectionManager.Interface<TSocket>`, `.AddParams<TSocket>`, `.ConnectionMetadata`.

### Server Factory Functions

- **Import:** `import { createWebsocketsServer, attachWebsocketsServer } from "@webiny/api-websockets-standalone"`
- **Usage:** `createWebsocketsServer({ port, host, plugins, heartbeatInterval })` for standalone mode (creates HTTP+WS server). `attachWebsocketsServer({ server, plugins, heartbeatInterval })` for attach mode (uses existing HTTP server). Both return `IWebsocketsServer` with `start()`/`stop()`/`port()`.

### FileAfterCreateEventHandler (File Manager)

- **Import:** `import { FileAfterCreateEventHandler } from "@webiny/api-file-manager/features/file/CreateFile/events.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/file/CreateFile/events.ts`
- **Usage:** Hook into file creation. Implement `.handle(event)` where `event.payload.file` is the created file. Register via `FileAfterCreateEventHandler.createImplementation({ implementation, dependencies })`.

### FileUrlGenerator (File Manager)

- **Import:** `import { FileUrlGenerator } from "@webiny/api-file-manager/features/file/FileUrlGenerator/abstractions.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/file/FileUrlGenerator/abstractions.ts`
- **Usage:** Generates full URLs for files. `generateUrl(file)` is async; the default implementation puts the prefix from `FileUrlPrefixProvider` in front of the file key. Registered as singleton (per request container).
- **Prefix:** `FileUrlPrefixProvider.getPrefix()` (same import path). The default reads `srcPrefix` from the File Manager settings once per request; register your own implementation to load the prefix from elsewhere.

### GetFileByUrlUseCase (File Manager)

- **Import:** `import { GetFileByUrlUseCase } from "@webiny/api-file-manager/features/file/GetFileByUrl/abstractions.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/file/GetFileByUrl/abstractions.ts`
- **Usage:** Retrieve a file by its public URL. Parses URL pathname, queries files by key. Returns `Result<File | undefined, Error>`. Rejects anonymous users via `IdentityContext`.

### FmGraphQLSchema (File Manager)

- **Import:** `import { FmGraphQLSchema } from "@webiny/api-file-manager/graphql/FmGraphQLSchema.js"`
- **Interface Type:** `GraphQLSchemaFactory.Interface` from `@webiny/api-graphql/graphql/abstractions.js`
- **Usage:** Single `GraphQLSchemaFactory` implementation for the entire FM GraphQL API (base types, settings, file CRUD, getFileByUrl). Registered in `FileManagerFeature`. Uses `builder.addTypeDefs()` and `builder.addResolver({ path, dependencies, resolver })` — no `context.container.resolve()` in resolvers.

### GetUploadPayloadUseCase (File Manager)

- **Import:** `import { GetUploadPayloadUseCase } from "@webiny/api-file-manager/features/upload/GetUploadPayload/index.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/upload/GetUploadPayload/abstractions.ts`
- **Usage:** DI abstraction for generating upload payloads (presigned URLs or HMAC tokens). `execute(file, settings)` returns `{ data, file }`. S3 implementation uses S3 presigned POST; server implementation uses HMAC tokens + upload URL. Registered by provider packages (`api-file-manager-s3` or `api-file-manager-server`).

### CreateMultiPartUploadUseCase (File Manager)

- **Import:** `import { CreateMultiPartUploadUseCase } from "@webiny/api-file-manager/features/upload/CreateMultiPartUpload/index.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/upload/CreateMultiPartUpload/abstractions.ts`
- **Usage:** DI abstraction for initiating multipart uploads. `execute({ file, numberOfParts })` returns `{ file, uploadId, parts }`. S3 implementation uses S3 multipart API; server implementation creates local part directories with HMAC-signed URLs.

### CompleteMultiPartUploadUseCase (File Manager)

- **Import:** `import { CompleteMultiPartUploadUseCase } from "@webiny/api-file-manager/features/upload/CompleteMultiPartUpload/index.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/upload/CompleteMultiPartUpload/abstractions.ts`
- **Usage:** DI abstraction for completing multipart uploads. `execute({ fileKey, uploadId })` returns `void`. S3 implementation uses S3 `CompleteMultipartUploadCommand`; server implementation reassembles parts from local disk.

### FmUploadGraphQLSchema (File Manager)

- **Import:** `import { FmUploadGraphQLSchema } from "@webiny/api-file-manager/graphql/FmUploadGraphQLSchema.js"`
- **Interface Type:** `GraphQLSchemaFactory.Interface` from `@webiny/api-graphql/graphql/abstractions.js`
- **Usage:** Shared `GraphQLSchemaFactory` for FM upload operations (presigned payloads, multipart upload). Resolves `GetUploadPayloadUseCase`, `CreateMultiPartUploadUseCase`, `CompleteMultiPartUploadUseCase` from DI. Registered automatically by `FileManagerFeature`. Provider packages only need to register their implementations of the three abstractions.

### ExtractMetadataHandler (File Manager)

- **Import:** `import { ExtractMetadataHandler } from "@webiny/api-file-manager/features/extractMetadata/ExtractMetadataHandler.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/extractMetadata/ExtractMetadataHandler.ts`
- **Usage:** Shared event handler that triggers the `fileManagerExtractMetadata` background task after a file is created. Uses `FileAfterCreateEventHandler.createImplementation` with `TaskService` as a dependency. Registered by provider packages (`api-file-manager-s3` or `api-file-manager-server`) alongside their storage-specific `ExtractMetadataTaskDefinition`.

### ExtractMetadataInput (File Manager)

- **Import:** `import type { ExtractMetadataInput } from "@webiny/api-file-manager/features/extractMetadata/ExtractMetadataInput.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/extractMetadata/ExtractMetadataInput.ts`
- **Usage:** Input interface for the metadata extraction task (`{ fileId: string }`). Used by both `ExtractMetadataHandler` and provider-specific `ExtractMetadataTask` implementations.

### AssetFactory (File Manager — Asset Delivery)

- **Import:** `import { AssetFactory } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/assetDelivery/Asset/abstractions.ts`
- **Usage:** DI factory for creating `Asset` instances. `AssetFactory.Interface` has a `create(data: AssetData): Asset` method. Registered by `AssetDeliveryFeature`. Used by provider-specific resolvers (`S3AssetResolver`, `LocalAssetResolver`) instead of direct `new Asset()` calls. The `Asset.withProps()` copy pattern remains internal.

### AssetRequestFactory (File Manager — Asset Delivery)

- **Import:** `import { AssetRequestFactory } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/assetDelivery/AssetRequest/abstractions.ts`
- **Usage:** DI factory for creating `AssetRequest` instances. `AssetRequestFactory.Interface` has a `create(data: AssetRequestData): AssetRequest` method. Registered by `AssetDeliveryFeature`. Used by `FilesAssetRequestResolver` and `PrivateFileAssetRequestResolver` instead of direct `new AssetRequest()` calls.

### StreamAssetReply (File Manager — Asset Delivery)

- **Import:** `import { StreamAssetReply } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/assetDelivery/StreamAssetReply/abstractions.ts`
- **Usage:** DI factory abstraction for creating streaming asset replies (HTTP 200, cache-control, content-type). Default implementation registered by `AssetDeliveryFeature`. `StreamAssetReply.Interface` has a `create(asset): AssetReply` method. Decoratable by provider packages if they need custom reply behavior.

### ObjectKey (File Manager — Asset Delivery)

- **Import:** `import { ObjectKey } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/assetDelivery/ObjectKey/abstractions.ts`
- **Usage:** DI factory for parsing bucket keys (`tenants/<tenant>/files/<id>/...`). `ObjectKey.Interface` has `from(key): ObjectKey.Instance` where the instance exposes `id()` and `relativeKey()`. Registered by `AssetDeliveryFeature`. Used by asset resolvers and threat detection in both provider packages.

### Asset (File Manager — Asset Delivery)

- **Import:** `import { Asset } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Type:** See `packages/api-file-manager/src/delivery/AssetDelivery/Asset.ts`
- **Usage:** Domain class representing an uploaded file for delivery. Created via `Asset.create(data)` (private constructor). Exposes `getId()`, `getTenant()`, `getKey()`, `getSize()`, `getContentType()`, `getExtension()`, `getContents()`, `clone()`, `withProps()`. Accepts `setContentsReader()` and `setOutputStrategy()`.

### AssetRequest (File Manager — Asset Delivery)

- **Import:** `import { AssetRequest } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Type:** See `packages/api-file-manager/src/delivery/AssetDelivery/AssetRequest.ts`
- **Usage:** Domain class representing an incoming asset request. Created via `AssetRequest.create(data)` (private constructor). Exposes `getKey()`, `getOptions()`, `setOptions()`, `getContext()`, `getExtension()`. `AssetRequestOptions` type is also exported.

### AssetReply (File Manager — Asset Delivery)

- **Import:** `import { AssetReply } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Type:** See `packages/api-file-manager/src/delivery/AssetDelivery/abstractions/AssetReply.ts`
- **Usage:** Base class for asset delivery responses. Created via `AssetReply.create(params?)`. Exposes `getCode()`, `setCode()`, `getBody()`, `setBody()`, `getHeaders()`, `setHeaders()`. Subclassed by `NullAssetReply`, `S3ErrorAssetReply`, `S3RedirectAssetReply`.

### createAssetDeliveryPluginLoader (File Manager — Asset Delivery)

- **Import:** `import { createAssetDeliveryPluginLoader } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js"`
- **Type:** See `packages/api-file-manager/src/delivery/AssetDelivery/createAssetDeliveryPluginLoader.ts`
- **Usage:** Wraps a plugin factory so it only loads when `WEBINY_FUNCTION_TYPE === "asset-delivery"`. Used by S3 and server packages to conditionally load asset delivery config.

### MetadataWriter (File Manager — Upload)

- **Import:** `import { MetadataWriter } from "@webiny/api-file-manager/features/upload/WriteFileMetadata/abstractions.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/upload/WriteFileMetadata/abstractions.ts`
- **Usage:** DI abstraction for writing file metadata to the key-value store. `MetadataWriter.Interface` has a `write(files: File[]): Promise<void>` method. Registered by `WriteFileMetadataFeature`. Used by `WriteMetadataAfterCreateHandler` and `WriteMetadataAfterBatchCreateHandler` event handlers.

### MetadataReader (File Manager — Upload)

- **Import:** `import { MetadataReader } from "@webiny/api-file-manager/features/upload/ReadFileMetadata/abstractions.js"`
- **Interface Type:** See `packages/api-file-manager/src/features/upload/ReadFileMetadata/abstractions.ts`
- **Usage:** DI abstraction for reading file metadata from the key-value store. `MetadataReader.Interface` has a `read(fileId: string): Promise<AssetMetadata | undefined>` method. Registered by `ReadFileMetadataFeature`. Used by `ExtractMetadataTask` and `GetFileContentsByIdUseCase` in both provider packages.

### Encryption

- **Import:** `import { Encryption } from "@webiny/api-core/features/encryption"`
- **Interface Type:** See `packages/api-core/src/features/encryption/abstractions.ts`
- **Usage:** Synchronous symmetric encrypt/decrypt backed by AES-GCM. Reads `EncryptionPassphrase`, `EncryptionSalt`, `EncryptionAlgorithm` from `BuildParams` (driven by `<Infra.Encryption>` in `webiny.config.tsx`). When no passphrase is configured, `encrypt`/`decrypt` are no-op passthroughs — callers receive and emit plaintext. Use this wherever a feature needs to protect secrets at rest.

---

### ProcessCache

- **Import:** `import { ProcessCache } from "@webiny/api-core/features/processCache/index.js"`
- **Interface Type:** See `packages/api-core/src/features/processCache/ProcessCache.ts`
- **Usage:** Use it for anything loaded once and kept for the life of the process (WCP license, AI models, OAuth client documents). Never keep an unfinished promise in a module variable or a static: on Cloudflare several kernels share one process, and a promise never settles once the kernel that started it is destroyed. `load({ key, owner, load })` shares finished values with the whole process and unfinished work only within `owner`. Pass the kernel as the owner: inject `[KernelInstance, { optional: true }]` from `@webiny/api-kernel-core`. When a load got nothing and returns a stand-in value, return `failed: true` with it, so it never replaces a good value that another kernel loaded at the same time.

---

### StringFormatter

- **Import:** `import { StringFormatter } from "@webiny/api-core/features/stringFormatter/index.js"`
- **Interface Type:** See `packages/api-core/src/features/stringFormatter/abstractions.ts`
- **Usage:** Consumer-facing string transforms for backend code. Exposes `slugify(value)` (URL-friendly slug); more methods will be added over time. Inject via a use case / repository's `dependencies` and call `this.stringFormatter.slugify(...)`. To change slug logic, decorate the fine-grained `Slugify` feature — not this one.

---

### Slugify

- **Import:** `import { Slugify } from "@webiny/api-core/features/slugify/index.js"`
- **Interface Type:** See `packages/api-core/src/features/slugify/abstractions.ts`
- **Usage:** Single-method (`execute(value)`) transform holding Webiny's canonical slug options. This is the fine-grained seam behind `StringFormatter.slugify()`. Prefer injecting `StringFormatter`; decorate `Slugify` when a project needs to change slug generation everywhere at once.

---

### DateFormatter

- **Import:** `import { DateFormatter } from "@webiny/api-core/features/dateFormatter/index.js"`
- **Interface Type:** See `packages/api-core/src/features/dateFormatter/abstractions.ts`
- **Usage:** Formats an absolute date/time as a string (`format(date)`). Backend output is deterministic (UTC, `YYYY-MM-DD HH:mm`), not viewer-locale dependent. Inject via `dependencies` and decorate the abstraction to change the format everywhere.

---

## Headless CMS Features

### Content Entry Features

#### GetEntryById

- **Import:** `import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/GetEntryById/abstractions.ts`
- **Usage:** Fetch single entry by exact revision ID

#### GetEntry

- **Import:** `import { GetEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntry"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/GetEntry/abstractions.ts`
- **Usage:** Get single entry by query parameters (where + sort)

#### ListLatestEntries

- **Import:** `import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/ListEntries/abstractions.ts`
- **Usage:** List latest entries (manage API)

#### ListPublishedEntries

- **Import:** `import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/ListEntries/abstractions.ts`
- **Usage:** List published entries (read API)

#### ListDeletedEntries

- **Import:** `import { ListDeletedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/ListEntries/abstractions.ts`
- **Usage:** List deleted entries (manage API)

#### CreateEntry

- **Import:** `import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/CreateEntry/abstractions.ts`
- **Usage:** Create new content entry

#### UpdateEntry

- **Import:** `import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/UpdateEntry/abstractions.ts`
- **Usage:** Update existing content entry

#### DeleteEntry

- **Import:** `import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/DeleteEntry/abstractions.ts`
- **Usage:** Delete content entry

#### Singleton entry publishing

- **Import:** `import { GetLatestSingletonEntryUseCase, GetPublishedSingletonEntryUseCase, UpdateSingletonEntryUseCase } from "@webiny/api-headless-cms/exports/api/cms/entry.js"` (also `webiny/api/cms/entry`)
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/*SingletonEntry*/abstractions.ts`
- **Usage:** A singleton model (tag `singleEntry`) supports draft, publish, unpublish and revisions only when tagged `$publishing:true` (`isPublishingEnabled(model)`). Untagged singletons keep one revision, `#0001`. The entry id comes from `createSingletonEntryId(model)`. GraphQL: read `get<S>` returns the published revision (empty values if none), preview `get<S>` the latest revision; both create the entry if missing. Manage has `get<S>Latest`, `get<S>Revision`, `get<S>Revisions`, `update<S>(revision, data)`, `update<S>RevisionDescription`, `create<S>From`, `publish<S>`, `unpublish<S>`, `delete<S>(revision)`; it has no `get<S>` without arguments. Singleton models without fields (`model.fields.length === 0`) have no API. SDL and resolvers: `graphql/schema/createSingularSDL.ts`, `createSingularResolvers.ts`, `resolvers/singular/`.

#### ListEntriesRepository

- **Import:** `import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentEntry/ListEntries/abstractions.ts`
- **Usage:** Repository for fetching entries from storage

#### Entry Data Factory Features

Injectable factories that transform raw input into domain `CmsEntry` objects. Live in `features/contentEntry/entryDataFactories/`. All are singletons. Token scope: `"Cms/Entry/<FactoryName>"`.

**`CreateEntryDataFactory`**

- **Import:** `import { CreateEntryDataFactory } from "@webiny/api-headless-cms/features/contentEntry/entryDataFactories/CreateEntryDataFactory"`
- **Usage:** `factory.create(model, rawInput, options?)` — new entry from raw input; handles defaults, validation, reference mapping, identity, status

**`UpdateEntryDataFactory`**

- **Import:** `import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/features/contentEntry/entryDataFactories/UpdateEntryDataFactory"`
- **Usage:** `factory.create(model, rawInput, originalEntry, options?, metaInput?)` — update; merges values, validates, maps references

**`CreateEntryRevisionFromDataFactory`**

- **Import:** `import { CreateEntryRevisionFromDataFactory } from "@webiny/api-headless-cms/features/contentEntry/entryDataFactories/CreateEntryRevisionFromDataFactory"`
- **Usage:** `factory.create(sourceId, model, rawInput, originalEntry, latestStorageEntry, options?)` — new revision; increments version, copies entry-level publishing meta

**`CreatePublishEntryDataFactory`**

- **Import:** `import { CreatePublishEntryDataFactory } from "@webiny/api-headless-cms/features/contentEntry/entryDataFactories/CreatePublishEntryDataFactory"`
- **Usage:** `factory.create(model, originalEntry, latestEntry)` — transition to published; validates, sets status + locked + publishing timestamps

**`CreateUnpublishEntryDataFactory`**

- **Import:** `import { CreateUnpublishEntryDataFactory } from "@webiny/api-headless-cms/features/contentEntry/entryDataFactories/CreateUnpublishEntryDataFactory"`
- **Usage:** `factory.create(originalEntry)` — transition to unpublished; clears live pointer, updates timestamps

**`CreateRepublishEntryDataFactory`**

- **Import:** `import { CreateRepublishEntryDataFactory } from "@webiny/api-headless-cms/features/contentEntry/entryDataFactories/CreateRepublishEntryDataFactory"`
- **Usage:** `factory.create(model, originalEntry)` — re-publish; remaps references, restores published state

### Content Model Features

#### GetModel

- **Import:** `import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentModel/GetModel/abstractions.ts`
- **Usage:** Retrieve single model by ID with access control

#### ListModels

- **Import:** `import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentModel/ListModels/abstractions.ts`
- **Usage:** List all accessible content models

#### GetModelRepository

- **Import:** `import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentModel/GetModel/abstractions.ts`
- **Usage:** Fetch model from cache (plugin + DB models)

#### ListModelsRepository

- **Import:** `import { ListModelsRepository } from "@webiny/api-headless-cms/features/contentModel/ListModels"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentModel/ListModels/abstractions.ts`
- **Usage:** Fetch all models from cache

#### ModelsFetcher

- **Import:** `import { ModelsFetcher } from "@webiny/api-headless-cms/features/contentModel/shared"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentModel/shared/abstractions.ts`
- **Usage:** Centralized model fetching with caching and access control

#### ModelCache

- **Import:** `import { ModelCache } from "@webiny/api-headless-cms/features/contentModel/shared"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentModel/shared/abstractions.ts`
- **Usage:** Cache for content models

#### PluginModelsProvider

- **Import:** `import { PluginModelsProvider } from "@webiny/api-headless-cms/features/contentModel/shared"`
- **Interface Type:** See `packages/api-headless-cms/src/features/contentModel/shared/abstractions.ts`
- **Usage:** Access to plugin-defined models

---

## Tenancy Features (Api-Core)

### GetTenantById

- **Import:** `import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/GetTenantById/abstractions.ts`
- **Usage:** Fetch a single tenant by ID from api-core tenant storage

### UpdateTenant (Api-Core)

- **Import:** `import { UpdateTenantUseCase } from "@webiny/api-core/features/tenancy/UpdateTenant"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/UpdateTenant/abstractions.ts`
- **Usage:** Update api-core tenant fields (status, name, description, etc.)
- **Note:** Accepts `Partial<Tenant>` with fields like `status: "enabled" | "disabled"`

### CreateTenant (Api-Core)

- **Import:** `import { CreateTenantUseCase } from "@webiny/api-core/features/tenancy/CreateTenant"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/CreateTenant/abstractions.ts`
- **Usage:** Create a new api-core tenant

### DeleteTenant (Api-Core)

- **Import:** `import { DeleteTenantUseCase } from "@webiny/api-core/features/tenancy/DeleteTenant"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/DeleteTenant/abstractions.ts`
- **Usage:** Delete an api-core tenant

### InstallTenant (Api-Core)

- **Import:** `import { InstallTenantUseCase } from "@webiny/api-core/features/tenancy/InstallTenant"`
- **Interface Type:** See `packages/api-core/src/features/tenancy/InstallTenant/abstractions.ts`
- **Usage:** Install a tenant (sets `isInstalled: true`)

---

## Tenant Manager Features

### CreateTenantUseCase

- **Import:** `import { CreateTenantUseCase } from "packages/tenant-manager/src/api/features/CreateTenant/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/CreateTenant/abstractions.ts`
- **Usage:** Create a new tenant CMS entry with optional `id` and `values: JSON`
- **Note:** Creates tenant with `isInstalled: false`

### DisableTenantUseCase

- **Import:** `import { DisableTenantUseCase } from "packages/tenant-manager/src/api/features/DisableTenant/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/DisableTenant/abstractions.ts`
- **Usage:** Disable a tenant by setting status to "disabled" in both api-core and tenant-manager
- **Note:** Updates api-core tenant first, then tenant-manager CMS entry

### EnableTenantUseCase

- **Import:** `import { EnableTenantUseCase } from "packages/tenant-manager/src/api/features/EnableTenant/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/EnableTenant/abstractions.ts`
- **Usage:** Enable a tenant by setting status to "enabled" in both api-core and tenant-manager
- **Note:** Updates api-core tenant first, then tenant-manager CMS entry

### UpdateTenantUseCase (Tenant Manager)

- **Import:** `import { UpdateTenantUseCase } from "packages/tenant-manager/src/api/features/UpdateTenant/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/UpdateTenant/abstractions.ts`
- **Usage:** Update tenant-manager CMS entry with partial tenant values
- **Note:** Accepts `Partial<TenantValues>` including `status: "enabled" | "disabled"`

### GetTenantByIdUseCase (Tenant Manager)

- **Import:** `import { GetTenantByIdUseCase } from "packages/tenant-manager/src/api/features/GetTenantById/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/GetTenantById/abstractions.ts`
- **Usage:** Fetch tenant from tenant-manager CMS storage

### GetCurrentTenantUseCase

- **Import:** `import { GetCurrentTenantUseCase } from "packages/tenant-manager/src/api/features/GetCurrentTenant/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/GetCurrentTenant/abstractions.ts`
- **Usage:** Get the current tenant from context

### CreateAndInstallTenantUseCase

- **Import:** `import { CreateAndInstallTenantUseCase } from "packages/tenant-manager/src/api/features/CreateAndInstallTenant/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/CreateAndInstallTenant/abstractions.ts`
- **Usage:** Create and install a tenant in one operation
- **Storage:** with more than one storage declared (retired ones count), the entry of a tenant root created must name its storage in `extensions.storage`; without one the install fails with `TenantManager/Storage/NotSelected`, before anything is created. With one storage there is no `extensions.storage` field, and the tenant goes on that storage. A sub-tenant's tenant always goes on its creator's.

### TenantEntryStorages

- **Import:** `import { TenantEntryStorages } from "packages/tenant-manager/src/api/features/TenantStorage/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/TenantStorage/abstractions.ts`
- **Usage:** `nameIn(model, entries)` fills in `extensions.storage` on tenant entries that don't name one: an installed tenant's from its core record, a sub-tenant's new tenant's from its creator's. Decorators of the CMS read use cases (`ListLatestEntriesUseCase`, `GetLatestEntriesByIdsUseCase`, `GetEntriesByIdsUseCase`) call it, so the Admin, GraphQL and the SDK read the same value. It never writes.

### MoveTenantToStorageUseCase / CancelTenantMoveUseCase / RetryTenantMoveUseCase / GetTenantMoveUseCase / ListTenantMovesUseCase

- **Import:** `import { MoveTenantToStorageUseCase } from "packages/tenant-manager/src/api/features/TenantMove/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/TenantMove/abstractions.ts`
- **Usage:** Move an installed tenant to another Postgres storage. Only for a request to root by an identity with the Tenant Manager permission (`TenantAccess.canMoveTenants`). `MoveTenantToStorageUseCase.execute({ tenantId, storage })` starts one background task that does the whole move, while the tenant can be used: it checks, copies and verifies the data, compares who has access once more, switches the tenant by itself, and then carries over what changed meanwhile (`TenantCatchUpRounds`). The old data is kept. `CancelTenantMoveUseCase.execute({ tenantId, moveId })` ends a move until the switch. `RetryTenantMoveUseCase` takes the same input after a failure: before the switch it starts a new move, after it the same move goes on. A tenant whose move hasn't finished after the switch can't be moved again. `GetTenantMoveUseCase.execute(tenantId)` answers with the latest move, how many of the tenant's tasks wait for it, and until when it catches up at least (`catchesUpUntil`), `ListTenantMovesUseCase.execute({ tenantIds })` with the latest move of each of those tenants, 100 at most, without the ones never moved. GraphQL: `tenantManager { moveTenantToStorage, cancelTenantMove, retryTenantMove, getTenantMove, listTenantMoves }`.
- **State:** `TenantMovesRepository` keeps it in the global key-value store: a record per move (`TenantMove`: its steps, how much is copied, rounds, conflicts, the error) and one `TenantMoveTurn` per tenant, replaced only by conditional writes. So of a new move, a cancel, the switch and another try only one goes ahead, and an earlier run of the task stops before its next change. A move that saved nothing for 20 minutes counts as failed. From the switch on, the task tries again by itself up to three times in a row before the move fails. A switch that failed for good, with the tenant still on its old storage, leaves a move that was never switched: another one can start, also to another storage. `TenantCopying`, `TenantSwitch` and `TenantCatchingUp` do the work, and answer with a `Result`.
- **Messages:** `TenantMoveMessages` tells open pages over the websocket that a move changed, after every saved change (`OngoingMove`, and the use cases that start, cancel and retry). Root's pages get `tenantManager.tenantMove.started`, `tenantManager.tenantMove.changed` for another step, round or outcome, and `tenantManager.tenantMove.progressed` for progress within a step, every 2 seconds at most. The moved tenant's pages get `tenantManager.dataSync.changed`. The messages hold nothing else (`packages/tenant-manager/src/shared/liveUpdateActions.ts`). They're sent in the background, one that fails is only logged, and a request or a task's run waits up to 5 seconds for them at its end (`waitUntilSent`), because on Lambda nothing goes on after that.
- **Admin:** `LiveUpdates` in `packages/tenant-manager/src/admin` knows whether the websocket is connected, from `WebsocketConnectionEventHandler` of `@webiny/app/features/websocketEvents`. `RepeatedRefresh` reads on a message, on focus and after a reconnect. For progress it reads every 3 seconds at most, however many moves are running. By itself the list and the panel ask every 30 seconds then, and every 3 without a websocket. A hidden page doesn't ask.

### GetDataSyncUseCase / CheckDataSyncPossibleUseCase

- **Import:** `import { GetDataSyncUseCase } from "packages/tenant-manager/src/api/features/DataSync/abstractions.js"`
- **Interface Type:** See `packages/tenant-manager/src/api/features/DataSync/abstractions.ts`
- **Usage:** What the people in a moved tenant are told. For anybody who is signed in and has any permission in the current tenant (`TenantAccess.isInCurrentTenant`), never about another tenant. `GetDataSyncUseCase.execute()` answers with `{ id, status }`, or `null` while the tenant doesn't run on the target of its latest move, or when the deploy has no storages to move it between. `running` until a catch-up round that started 30 seconds or more after the switch has ended (`TenantMove.hasChangesOfPeople`), `failed` when the move failed before that, then `finished`. It names no storage, error or conflict. `CheckDataSyncPossibleUseCase.execute()` tells whether the deploy has storages to move the tenant between at all (`MovableStorages`): the Admin reads both along with the current tenant, before a page can open any content, and asks for the sync only where one is possible: when a message says that it changed, and by itself every 5 minutes, or every 30 seconds without a websocket. GraphQL: `tenantManager { getDataSync, isDataSyncPossible }`.

---

## Mailer Features

Send mail through `SendMailUseCase`. Each transport is a `MailTransportFactory` that reads its own configuration. `@webiny/api-mailer` has no transport of its own. SMTP is the `@webiny/mailer-smtp` package, exported from `webiny/extensions` as `Api.Mailer.Smtp`: the project templates render `<Api.Mailer.Smtp />` in `webiny.config.tsx`, and replacing SMTP means replacing that component. Other providers are extensions from the webiny/extensions repository, installed with `yarn webiny extension mailer/resend` (also `mailer/sendgrid`, `mailer/ses`); each renders an `Api.Extension` that registers a `MailTransportFactory` reading `WEBINY_API_*` environment variables when mail is sent. See `skills/user-skills/mailer-providers`. `MailerService` (which picks the transport) is internal to `api-mailer` and not exported from `webiny/api/mailer`.

Stored transport settings are core: a transport that needs them registers a `TransportSettingsDefinition`, and `@webiny/api-mailer` reads, saves, encrypts and audits them. SMTP is one such definition.

### SendMailUseCase

- **Import:** `import { SendMailUseCase } from "webiny/api/mailer"`
- **Interface Type:** See `packages/api-mailer/src/features/SendMail/abstractions.ts`
- **Usage:** The way to send mail. Accepts `TransportSendData` (`to`, `from`, `subject`, `text|html`, …), validates with zod, publishes `MailBeforeSend`/`MailAfterSend`/`MailSendError` domain events. With no transport configured it fails with `NoTransportAvailableError`; handle that instead of asking first.

### IsMailerConfiguredUseCase

- **Import:** `import { IsMailerConfiguredUseCase } from "webiny/api/mailer"`
- **Interface Type:** See `packages/api-mailer/src/features/IsMailerConfigured/abstractions.ts`
- **Usage:** `execute(): Promise<boolean>`, whether a transport is set up. Does not connect or send. Only for a question that must be answered before anything is sent (the password reset request uses it). No permission check.

### MailTransportFactory

- **Import:** `import { MailTransportFactory, MailTransport } from "webiny/api/mailer"`
- **Interface Type:** See `packages/api-mailer/src/domain/MailTransport/abstractions.ts`
- **Usage:** Register a custom mail transport (SES, an HTTP API). `createTransport()` takes no arguments, reads the transport's own configuration (env vars, stored settings, anything) and returns a `MailTransport`, or `null` when not configured. The last registered factory that returns a transport is used. Examples are the `mailer/resend`, `mailer/sendgrid` and `mailer/ses` extensions in the webiny/extensions repository.

### TransportSettingsDefinition

- **Import:** `import { TransportSettingsDefinition } from "webiny/api/mailer"`
- **Interface Type:** See `packages/api-mailer/src/domain/TransportSettings/abstractions.ts`
- **Usage:** Register one (multiple implementations allowed) for a transport whose settings are stored and edited in Settings > Mailer. Declares `transport` (the factory's `name`), a zod `schema` for saved input, `secrets` (encrypted at rest, never returned by the API or put in events, kept when a save leaves them out), `secretsBoundTo` (fields whose change requires the secrets again), optional `withDefaults()`, `getCodeSettings()` (settings set in code, which lock saving) and `storageKey` (default `Mailer/Settings/Transport/<transport>`). The core mailer then provides `GetSettingsUseCase`, `SaveSettingsUseCase`, the `mailer.settings` permission check, the save events, the audit log (`api-audit-logs`) and the JSON GraphQL fields `mailer.getTransportSettings` / `mailer.saveTransportSettings`. SMTP's definition: `packages/mailer-smtp/src/api/features/SmtpSettings/SmtpSettingsDefinition.ts`.

### GetSettingsRepository (Mailer)

- **Import:** `import { GetSettingsRepository } from "webiny/api/mailer"`
- **Interface Type:** See `packages/api-mailer/src/features/GetSettings/abstractions.ts`
- **Usage:** For the transport itself (its `MailTransportFactory`): `get<TSettings>(transport)` returns `{ settings, source }` with secrets decrypted and defaults applied. `source: "code"` when `getCodeSettings()` returned settings, `"storage"` when saved through the API. No permission check.

### GetSettingsUseCase (Mailer)

- **Import:** `import { GetSettingsUseCase } from "webiny/api/mailer"`
- **Interface Type:** See `packages/api-mailer/src/features/GetSettings/abstractions.ts`
- **Usage:** `execute(transport)`, for APIs: requires `mailer.settings`, returns `{ settings, source }` without the secrets. Fails with `UnknownTransportSettings` when no definition is registered for the transport.

### SaveSettingsUseCase (Mailer)

- **Import:** `import { SaveSettingsUseCase } from "webiny/api/mailer"`
- **Interface Type:** See `packages/api-mailer/src/features/SaveSettings/abstractions.ts`
- **Usage:** `execute(transport, input)`. Requires `mailer.settings`, validates with the definition's schema, fails with `SettingsLockedByCode` when the settings come from code. Fields left out keep their stored value; a left-out secret is kept unless a `secretsBoundTo` field changed. Publishes `MailerSettingsBeforeSaveEvent` / `MailerSettingsAfterSaveEvent` with `{ transport, input | settings }`, secrets left out; `api-audit-logs` records the after-save event for every transport.

### Mailer settings screen (Admin)

`@webiny/app-mailer` owns the Settings > Mailer route, the menu item and the test email. A transport package adds its form by decorating `MailerTransportSettings` (render `Original` too). `GetTransportSettingsUseCase` and `SaveTransportSettingsUseCase` (from `@webiny/app-mailer`) read and save any transport's settings by name and return a `Result` whose error carries the API's mailer error code (`Mailer/Settings/*`, classes exported from `@webiny/app-mailer`), so the form needs no GraphQL of its own. To hold the test back while its form has unsaved changes, it registers a `TestMailGuard`. It reads and clears the test's state through `TestMailState`. All of these are exported from `@webiny/app-mailer`. See `packages/mailer-smtp/src/admin/presentation/SmtpSettings/`.

---

## Database Features

### DbRegistry

- **Import:** `import { DbRegistry } from "@webiny/db/exports/api/db.js"`
- **Interface Type:** See `packages/db/src/features/DbRegistry/abstractions.ts`
- **Usage:** Registry for DynamoDB entities/tables. Registered as singleton via `DbRegistryFeature`. Provides `register()`, `getOneItem()`, `getItem()`, `getItems()` methods for looking up registered entities by app and tags. Namespace exports `DbRegistry.Interface`, `DbRegistry.RegisterParams`, `DbRegistry.RegistryItem`.

### OpenSearchClient

- **Import:** `import { OpenSearchClient } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchClient/abstraction.ts`
- **Usage:** DI wrapper around the OpenSearch `Client`. Call `use()` to get the raw client. Registered as an instance by `registerOpenSearchCore()` — receives the client directly, no intermediate context layer.

### OpenSearchClientFactory

- **Import:** `import { OpenSearchClientFactory } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchClientFactory/abstraction.ts`
- **Usage:** Factory for creating new OpenSearch client instances. Registered by `registerOpenSearchCore()`.

### OpenSearchQueryBuilderOperator

- **Import:** `import { OpenSearchQueryBuilderOperator } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchQueryBuilderOperator/abstractions/OpenSearchQueryBuilderOperator.ts`
- **Usage:** DI abstraction for query builder operators (eq, not, contains, gt, etc.). Each operator is registered as a singleton via `createImplementation`. 15 built-in operators provided by `OpenSearchQueryBuilderOperatorFeature`.

### OpenSearchQueryBuilderOperatorRegistry

- **Import:** `import { OpenSearchQueryBuilderOperatorRegistry } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchQueryBuilderOperator/abstractions/OpenSearchQueryBuilderOperatorRegistry.ts`
- **Usage:** Registry that collects all `OpenSearchQueryBuilderOperator` implementations via `{ multiple: true }` DI. Provides `get(operatorName)` and `getAll()`. Registered as singleton by `OpenSearchQueryBuilderOperatorFeature`.

### OpenSearchField

- **Import:** `import { OpenSearchField } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchField/abstractions/OpenSearchField.ts`
- **Usage:** DI abstraction for OpenSearch field descriptors. Carries field metadata (`field`, `path`, `keyword`, `unmappedType`, `sortable`, `searchable`) and provides `getPath()`, `getBasePath()`, `getSortOptions()`, `toSearchValue()`. Instances are created via `OpenSearchFieldFactory`.

### OpenSearchFieldFactory

- **Import:** `import { OpenSearchFieldFactory } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchField/abstractions/OpenSearchFieldFactory.ts`
- **Usage:** Factory for creating `OpenSearchField.Interface` instances from params. Registered as singleton by `OpenSearchFieldFeature`. Use `factory.create({ field, path, keyword, ... })` instead of direct class instantiation.

### OpenSearchFieldAll

- **Import:** `import { OpenSearchFieldAll } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Usage:** The wildcard sentinel value (`"*"`) used to match any field path. Exported as a standalone const (not a namespace member) due to a Rspack/swc bundler limitation with namespace runtime values.

### OpenSearchIndex

- **Import:** `import { OpenSearchIndex } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchIndex/abstractions/OpenSearchIndex.ts`
- **Usage:** DI abstraction for OpenSearch index configuration. Provides `readonly body: OpenSearchIndexRequestBody` and `canUse(): boolean`. Register implementations to provide index settings.

### OpenSearchIndexRegistry

- **Import:** `import { OpenSearchIndexRegistry } from "@webiny/api-opensearch/exports/api/opensearch.js"`
- **Interface Type:** See `packages/api-opensearch/src/features/OpenSearchIndex/abstractions/OpenSearchIndexRegistry.ts`
- **Usage:** Registry that collects all `OpenSearchIndex` implementations via `{ multiple: true }` DI. Provides `getLastAdded()` (returns the last registered usable index) and `getAll()`. Registered as singleton by `OpenSearchIndexFeature`.

### AwsOpenSearchClientFactoryFeature

- **Import:** `import { AwsOpenSearchClientFactoryFeature } from "@webiny/api-opensearch-aws"`
- **Interface Type:** See `packages/api-opensearch-aws/src/features/AwsOpenSearchClientFactory/feature.ts`
- **Usage:** DI feature that replaces the base `OpenSearchClientFactory` with an AWS SigV4-signed variant. Register this feature in AWS deployments to transparently add SigV4 signing to all OpenSearch clients.

### createAwsOpenSearchClient

- **Import:** `import { createAwsOpenSearchClient } from "@webiny/api-opensearch-aws"`
- **Interface Type:** See `packages/api-opensearch-aws/src/createAwsOpenSearchClient.ts`
- **Usage:** Eagerly creates an AWS SigV4-signed OpenSearch client. Use for Lambda handlers that need a client immediately (e.g., event handlers). For DI-managed client creation, use `AwsOpenSearchClientFactoryFeature` instead.

### CmsEntryOpenSearchUtilsFeature

- **Import:** `import { CmsEntryOpenSearchUtilsFeature } from "@webiny/api-headless-cms-utils-os/features/CmsEntryOpenSearchUtilsFeature.js"`
- **Interface Type:** See `packages/api-headless-cms-utils-os/src/features/CmsEntryOpenSearchUtilsFeature.ts`
- **Usage:** Composite feature that registers all CMS OpenSearch utilities (field indexing, filtering, body building, sorting, querying, value search, full-text search, index management). Register once to get the full CMS OpenSearch query infrastructure.

### GetLatestPageByPathUseCase (Website Builder — Pages)

- **Import:** `import { GetLatestPageByPathUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js"`
- **Interface Type:** See `packages/api-website-builder/src/features/pages/GetLatestPageByPath/abstractions.ts`
- **Usage:** `.execute(path)` returns the latest non-deleted revision of the page at that path, whatever its status (draft, unpublished or published). Reads through `GetLatestPageByPathRepository` (`ListLatestEntriesUseCase`, so trashed pages are excluded). Fails with `PageNotFoundError` (code `WebsiteBuilder/Page/NotFound`) when no page is at the path, `PageNotAuthorizedError` without `wb.page` read permission or access to the page, or `PagePersistenceError` if storage fails. `GetPageByPathUseCase` is the published-only counterpart. GraphQL: `websiteBuilder { getLatestPageByPath(path: String!) }`, which returns the composed page and keeps the error code.

### GetGlobalComponentUseCase (Website Builder — Globals)

- **Import:** `import { GetGlobalComponentUseCase } from "@webiny/api-website-builder/exports/api/website-builder/globals.js"`
- **Interface Type:** See `packages/api-website-builder/src/features/globals/GetGlobalComponent/abstractions.ts`
- **Usage:** `.execute(name)` returns the stored instance of one `global: true` component (`{ name, elements, bindings }` of its `$global:{name}` element and everything inside it). Fails with `GlobalComponentNotFoundError` (code `WebsiteBuilder/GlobalComponent/NotFound`) if it was never saved, `PageNotAuthorizedError` without read permission, or `GlobalComponentPersistenceError` if storage fails — it never returns `null`. Reads through `GetGlobalComponentRepository`; by default one entry per component in the private `wbyWbGlobalComponent` CMS model. Requires `wb.page` read permission. GraphQL: `websiteBuilder { getGlobalComponent(name: String!) }`.

### ListGlobalComponentsUseCase (Website Builder — Globals)

- **Import:** `import { ListGlobalComponentsUseCase } from "@webiny/api-website-builder/exports/api/website-builder/globals.js"`
- **Interface Type:** See `packages/api-website-builder/src/features/globals/ListGlobalComponents/abstractions.ts`
- **Usage:** `.execute()` returns every stored global component, through `ListGlobalComponentsRepository`. The `getPageById`, `getPageByPath` and `updatePage` GraphQL responses merge these into the page's `elements` and `bindings`; globals never saved are rendered from manifest defaults on the frontend. Requires `wb.page` read permission. GraphQL: `websiteBuilder { listGlobalComponents }`.

### SaveGlobalComponentUseCase (Website Builder — Globals)

- **Import:** `import { SaveGlobalComponentUseCase } from "@webiny/api-website-builder/exports/api/website-builder/globals.js"`
- **Interface Type:** See `packages/api-website-builder/src/features/globals/SaveGlobalComponent/abstractions.ts`
- **Usage:** `.execute({ name, elements, bindings })` replaces the stored instance of that one global component, through `SaveGlobalComponentRepository`; other global components are not touched. Fails with `WebsiteBuilder/GlobalComponent/ValidationError` (nothing written) when `elements` or `bindings` is not an object, or `elements` lacks the `$global:{name}` element of that component. Requires `wb.page` edit permission. GraphQL: `websiteBuilder { saveGlobalComponent(name: String!, data: WbGlobalComponentInput!) }`. `UpdatePageUseCase` is decorated to drop `$global:*` elements (and everything inside them) and their bindings, so pages never store globals.
- **Custom storage:** register your own `GetGlobalComponentRepository`, `ListGlobalComponentsRepository` and `SaveGlobalComponentRepository` implementations to keep global components in another system.

### OAuth records and signing keys (`@webiny/oauth`)

- **Import:** `import { GrantRepository, RefreshTokenRepository, SigningKeys } from "@webiny/oauth/api"` (also `AuthorizationRequestRepository`, `AuthorizationCodeRepository`, `DeviceAuthorizationRepository`, `ClientRepository`, `OAuthConfig`, `OAuthClients`, `OAuthIssuer`)
- **Interface Type:** See `packages/oauth/src/api/features/*/abstractions.ts`
- **Usage:** Webiny as an OAuth 2.1 authorization server, added to every project by `<OAuth />` in `DefaultExtensions` and turned off with the `oauth: false` feature flag. A project changes its settings by mounting `<OAuth />` (from `@webiny/oauth`) once more in its `webiny.config.tsx` with props: `grantLifetime` and `accessTokenLifetime` (seconds; 7 days and 30 minutes by default) and `clients`; only a mount with props writes the `OAuth` build param, so the default mount never overrides it. Every record is an entry of a private model (`wbyOAuth*`) in the root tenant. The repositories are plain CMS repositories that know nothing about scopes: whoever uses them (a use case, `SigningKeys`) resolves them inside `TenantScopes.withRootTenant`, whichever tenant the request is for. A record's `tenant` value is the tenant it is about. Codes, refresh tokens and device codes are stored under their SHA-256 hash (`OpaqueToken.hash()`), and an expired record reads as `null`. `SigningKeys.getCurrent()` returns the ES256 key tokens are signed with: `WEBINY_OAUTH_SIGNING_KEY` when set, otherwise the oldest stored key (one is created and stored on first use, with its private JWK encrypted by `Encryption`). Stored keys are kept per process in `SigningKeysCache` for `SIGNING_KEYS_MAX_AGE` (300 s, the JWKS `max-age`), and `listPublic()` decrypts nothing. Routes: `GET /.well-known/oauth-authorization-server[/*]` (RFC 8414) and `GET /oauth/jwks`.

### OAuth flows and Webiny access tokens (`@webiny/oauth`)

- **Import:** `import { ExchangeTokenUseCase, StartAuthorizationUseCase, StartDeviceAuthorizationUseCase, RevokeTokenUseCase, GrantRevoker, AccessTokens, getOAuthActor } from "@webiny/oauth/api"` (also the consent use cases `GetAuthorizationRequestUseCase`, `ApproveAuthorizationRequestUseCase`, `DenyAuthorizationRequestUseCase`, `GetDeviceAuthorizationUseCase`, `ApproveDeviceAuthorizationUseCase`, `DenyDeviceAuthorizationUseCase`, and `GetCurrentSessionUseCase`)
- **Interface Type:** See `packages/oauth/src/api/features/*/abstractions.ts`
- **Usage:** Routes: `GET /oauth/authorize` (stores the request, redirects to `<admin>/oauth/authorize?request=<id>`; an unknown client, or a redirect the client did not register or the client policy does not allow, gets an HTML error page and is never redirected), `POST /oauth/device_authorization` (RFC 8628, `verification_uri` = `<admin>/device`), `POST /oauth/token` (`authorization_code` with PKCE S256, `refresh_token` with rotation, the device code grant; each grant type is a `TokenGrantHandler`) and `POST /oauth/revoke` (RFC 7009, revokes the whole grant). The routes resolve their use cases inside `TenantScopes.withRootTenant`. Errors are `OAuthProtocolError` (RFC 6749 `error` + `error_description`), sent with `cache-control: no-store`. A code or a rotated refresh token presented again revokes its grant (`GrantRevoker`). GraphQL on `/graphql`: `oauth { getAuthorizationRequest, getDeviceAuthorization, getCurrentSession }` and `oauth { approveAuthorizationRequest, denyAuthorizationRequest, approveDeviceAuthorization, denyDeviceAuthorization }`; approving needs a person signed in with the IdP (never a Webiny token) and creates a grant for the tenant Admin is in, with the identity's snapshot (no permissions). Access tokens are ES256 JWTs (`typ: at+jwt`) with `sub`, `tenant`, `grant_id`, `client_id`, `scope`; `exp` never passes the grant's absolute expiry. `WebinyOAuthIdentityProvider` (a `JwtIdentityProvider`) rejects a token with 401 when its tenant isn't the request's `x-tenant` or its grant is revoked or expired, and returns a `type: "admin"` identity, so permissions load by identity id from the user's current roles. `getOAuthActor(identity)` reads `context.oauth` (`clientId`, `clientName`, `grantId`) of a request made with a Webiny token.

### OAuth clients and resource-bound tokens (`@webiny/oauth`)

- **Import:** `import { OAuthClients, ClientAuthenticator, ClientRepository, MetadataDocumentFetcher, OAuthResource, OAuthResources, RegisterClientUseCase, OAuthClient, OAuthClientPolicy } from "@webiny/oauth/api"`
- **Interface Type:** See `packages/oauth/src/api/features/clients/abstractions.ts` and `packages/oauth/src/api/features/resources/abstractions.ts`
- **Usage:** There are no built-in clients. A client registers itself with `POST /oauth/register` (RFC 7591, JSON; `token_endpoint_auth_method` `none`, `client_secret_post` or `client_secret_basic`, the default; a secret is returned once and stored as its SHA-256 in the private `wbyOAuthClient` model), or uses the `https` URL of its metadata document as its `client_id` (Client ID Metadata Documents: fetched by `MetadataDocumentFetcher` over `https` only, never from a private, loopback or link-local address, max 5 KB, 5 s, no redirects, cached per `Cache-Control`; the document's `client_id` must be its own URL and its auth method `none`). Redirect URIs are `https`, or `http` to `127.0.0.1`, `[::1]` or `localhost` on any port. `OAuthClients.get(clientId)` resolves either kind; `ClientAuthenticator` checks the client, its grant type and, for a confidential client, its secret. The client policy is `<OAuth />`'s `clients` prop: `<OAuth clients={{ allowedRedirectHosts: ["claude.ai", "*.example.com"], dynamicRegistration: false, metadataDocuments: false }} />`; it is open by default and is checked at registration and at every authorize. Resource indicators (RFC 8707): `resource` on `/oauth/authorize`, `/oauth/device_authorization` and `/oauth/token` must be a registered `OAuthResource` (`path` under the API URL; the API itself, `""`, is always registered); the grant keeps it and every token's `aud` is it, through refreshes. A token whose `aud` isn't the API itself authenticates nobody on the API (GraphQL runs it as anonymous); a feature that serves its own resource registers an `OAuthResource` and checks its tokens with `AuthenticateAccessTokenUseCase.execute({ token, resource: "/its-path" })` in the token's tenant scope (`AccessToken.unverifiedTenant(token)` says which), which `WebinyOAuthIdentityProvider` also uses for the API (`resource: ""`).

### MCP endpoint (`@webiny/mcp-server`)

- **Import:** `import { McpToolCatalog, McpConfig, McpProtocolServer, ServeMcpRequestUseCase, GetProtectedResourceMetadataUseCase } from "@webiny/mcp-server/api"`
- **Interface Type:** See `packages/mcp-server/src/api/features/*/abstractions.ts`
- **Usage:** The project's own remote MCP server at `<api>/mcp`, added to every project by `<McpServer />` in `DefaultExtensions` (left out of the build with `oauth: false`). An AI Power-Ups feature gated at `register()` on the flag `aiPowerups.mcp`, which is in `LICENSE_CHECKS`: on when the WCP license sells it (`aiPowerups.options.mcp`, `ILicense.canUseAiMcp()`), and the config can only turn it off (`aiPowerups: { mcp: false }`). Tools are the registered `AiSdkToolDefinition`s, the same ones the Admin assistant gets: `AiSdkToolDefinition.availableIn` (`"assistant"`, `"mcp"`; unset means both) limits a tool to one side, `AiSdkTools.getToolSet()` leaves out MCP-only tools, and `McpToolCatalog` leaves out assistant-only tools and those hidden with `<McpServer.HiddenTools tools={["createRole"]} />` (from `@webiny/mcp-server`; it writes the `Mcp` build param). `POST /mcp` is stateless Streamable HTTP with JSON responses (`GET`/`DELETE` answer 405); without a usable token it answers 401 with `WWW-Authenticate: Bearer resource_metadata="<origin>/.well-known/oauth-protected-resource<api path>/mcp"`. Only tokens whose `aud` is `<api>/mcp` work there; the tenant comes from the token, and the tools run in that tenant's scope as the token's user (`IdentityContext.withIdentity`). Inputs are checked against the tool's schema before its handler is built; a thrown error is an `isError` result. `GET /.well-known/oauth-protected-resource/*` is RFC 9728 metadata naming the API as the authorization server. MCP-only tool: `getCurrentSession`.

## Workflows Features

### ListReviewsAcrossAppsUseCase

- **Import:** `import { ListReviewsAcrossAppsUseCase } from "@webiny/workflows/api/features/review/ListReviewsAcrossApps/index.js"`
- **Interface Type:** See `packages/workflows/src/api/features/review/ListReviewsAcrossApps/abstractions.ts`
- **Usage:** `.execute({ scope, where, sort, limit, after })` returns one page of the current viewer's reviews across every app. `scope` is `assignedToMe`, `pool` or `myRequests`. It merges the read filter of every registered `ReviewListReadFilterProvider` and makes one `ListReviewsUseCase` call; each row carries the viewer's flags. Fails with `WorkflowsNotAuthenticatedError`, `ReviewPersistenceError` or an error of `ListReviewsUseCase`. GraphQL: `workflows { listReviewsAcrossApps }`.

### ReviewListReadFilterProvider

- **Import:** `import { ReviewListReadFilterProvider } from "@webiny/workflows/api/features/review/ReviewListReadFilterProvider/index.js"`
- **Interface Type:** See `packages/workflows/src/api/features/review/ReviewListReadFilterProvider/abstractions.ts`
- **Usage:** One implementation per app; consumers inject it with `{ multiple: true }`. `.build()` returns `Result<ReviewListReadFilter, ReviewPersistenceError>`: the part of the cross-app list read filter that covers the app's namespaces (permissions and folder rules only, no content is read). Implemented by `CmsEntryReviewListReadFilterProvider` (`@webiny/workflows-cms`) and `WbPageReviewListReadFilterProvider` (`@webiny/workflows-wb`).

### SyncTargetFolderUseCase

- **Import:** `import { SyncTargetFolderUseCase } from "@webiny/workflows/api/features/review/SyncTargetFolder/index.js"`
- **Interface Type:** See `packages/workflows/src/api/features/review/SyncTargetFolder/abstractions.ts`
- **Usage:** Internal. `.execute({ model, targetId, folder, folderType })` writes the target's current folder into `targetContext.folder` of its active reviews, through `ReviewRepository.update`, with no review event. Called by the after-move and after-update handlers of the app adapters (`SyncReviewFolderOnEntryMove`, `SyncReviewFolderOnEntryUpdate`, `SyncReviewFolderOnPageMove`, `SyncReviewFolderOnPageUpdate`), which log a failure instead of throwing.

### ReviewNotificationSink

- **Import:** `import { ReviewNotificationSink } from "@webiny/workflows/api/features/notifications/ReviewNotificationSink/index.js"`
- **Interface Type:** See `packages/workflows/src/api/features/notifications/ReviewNotificationSink/abstractions.ts`
- **Usage:** Multiple implementations. `.receive({ review, stepId, event, deliveries })` gets every review notification `ReviewNotifierService` sends, after the websocket frames, deduplicated and limited to recipients who can read the content. A sink picks the events it handles; a throw is logged and never fails the review action. Implemented by `WorkflowReviewRequestedNotificationSink` (`@webiny/notifications-integrations`, admin inbox).

### ReviewRecipientReadFilter

- **Import:** `import { ReviewRecipientReadFilter } from "@webiny/workflows/api/features/notifications/ReviewRecipientReadFilter/index.js"`
- **Interface Type:** See `packages/workflows/src/api/features/notifications/ReviewRecipientReadFilter/abstractions.ts`
- **Usage:** Internal. `.filter({ review, recipientIds })` returns the `NotificationUser`s among the ids who can read the review's target revision now. One user lookup (with teams) and one `ReviewTargetReadAccess.filterReadableUsers` call. It never rejects: a missing read access adapter, a failed lookup or a failed check is logged and leaves everyone out. Used by `ReviewNotifierService` and the approved and rejected inbox handlers.

---

## Notes

- Always import abstractions from the feature path (not from package root)
- Use `Feature.Interface` type for constructor parameters
- Read the actual TypeScript interface file to see all available methods
- Interface files follow the pattern: `abstractions.ts` in the feature folder
