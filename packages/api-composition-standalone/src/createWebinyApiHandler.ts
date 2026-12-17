/**
 * Webiny API handler for the standalone Node HTTP server transport — storage-agnostic BASE.
 *
 * The ROOT container wires the Node HTTP transport (NodeHttpFeature = event type + router + HttpFeature)
 * plus the auth/tenant loader decorators (extract token / x-tenant from the IncomingMessage → shared
 * RequestIdentityLoader / RequestTenantLoader). The per-request feature stack is the transport-agnostic
 * `registerApiRequestStack` from `@webiny/api-composition-core` — the SAME stack the AWS handler uses.
 * The realtime transport hook installs the server WebSockets transport (vs AWS's API Gateway Management
 * API) with a SINGLE-PROCESS, in-process implementation. Background tasks and the scheduler are
 * ROOT-container singletons (below) — mirroring how the AWS handler registers background tasks at root,
 * and the WebSockets connection manager — rather than per-request transports; the scheduler fires timers
 * in-process (vs AWS's EventBridge). The storage variant is injected via `registerRootStorage`.
 *
 * The identity provider is a project extension (`<SelfHostedAuth />`, Okta, ...). Extensions register
 * in every tenant scope, and the identity is loaded in the request's tenant scope, so the
 * RequestIdentityLoader finds it there.
 */
import { GraphQLSchemaCacheFeature } from "@webiny/api-graphql";
import { EncryptionKeyCacheFeature } from "@webiny/api-core/features/encryption/index.js";
import { JwksStoreFeature } from "@webiny/api-core/idp/index.js";
import type { Container } from "@webiny/di";
import {
    createServerHandler,
    NodeHttpFeature,
    NodeHttpInputHandler
} from "@webiny/api-kernel-core/nodeHttp/index.js";
import { registerHttpTransport } from "@webiny/api-composition-core";
import { RandomProcessOwner } from "@webiny/api-kernel-core";
import { registerExtensions, registerRootExtensions } from "@webiny/handler";
import {
    ApiRequestRegistration,
    registerApiRequestStack,
    registerApiRequestStackInOneContainer,
    type RegisterApiRequestStackConfig
} from "@webiny/api-composition-core";
import { TenantScopesRootFeature } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import {
    WebsocketsServerRootFeature,
    WebsocketsStandaloneFeature,
    WebsocketsConnectionManager,
    attachWebsocketsServer
} from "@webiny/api-websockets-standalone";
import { WebsocketsServerAdapter } from "@webiny/api-websockets-standalone";
import { WebsocketsMessageBus } from "@webiny/api-websockets-standalone";
import { InProcessMessageBus } from "@webiny/api-websockets-standalone";
import { createBusMessageHandler } from "@webiny/api-websockets-standalone";
import { WebsocketsRedisFeature } from "@webiny/api-websockets-standalone-redis";
import { ProcessOwner } from "@webiny/api-kernel-core";
import { BackgroundTasksStandaloneFeature } from "@webiny/background-tasks-standalone";
import { startTaskRecovery } from "@webiny/background-tasks-standalone";
import { stopBackgroundTasks } from "@webiny/background-tasks-standalone";
import { DeleteTemporaryUploadsFeature } from "@webiny/api-file-manager-standalone";
import { FileManagerStandaloneFeature } from "@webiny/api-file-manager-standalone";
import { registerSchedulerServer, startSchedulerServer } from "~/scheduler/schedulerServer.js";
import { startBulkActionsServer } from "~/bulkActions/bulkActionsServer.js";
import { startFileManagerServer } from "~/fileManager/fileManagerServer.js";
import { createWebsocketsAuthenticator } from "~/websockets/createWebsocketsAuthenticator.js";
import { EmptyTrashBinsFeature } from "@webiny/api-headless-cms-bulk-actions-standalone";
import { ConfigPublicUrlsFeature } from "~/publicUrls/feature.js";
import { StandaloneConfig } from "~/config/abstractions.js";
import { EnvStandaloneConfig } from "~/config/EnvStandaloneConfig.js";
import { assertNoBakedSecrets } from "~/config/bakedSecrets.js";
import { assertFileStorage } from "~/config/assertFileStorage.js";
import { StandaloneCryptoConfigFeature } from "~/crypto/feature.js";
import {
    createLogger,
    registerRootAllowedRequestHeaders,
    registerRootBuildParams
} from "@webiny/api-composition-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { guardDeclaredTenantStorages } from "~/tenantStorages/guardDeclaredTenantStorages.js";

export interface CreateWebinyApiHandlerConfig {
    /**
     * Project-defined extensions, applied at register() time.
     */
    extensions: () => Parameters<typeof registerExtensions>[1];
    /**
     * Register the storage for this deployment in the root container. Unlike the AWS base, the
     * server base bakes in no DB assumption: the variant supplies the storage wiring. A storage that registers per request puts only its
     * connection and a `RequestStorage` in the root (see `registerApiRequestStack`).
     */
    registerRootStorage: (container: Container) => void | Promise<void>;
}

/*
 * The part of the 8 seconds a shutdown gets that running tasks and scheduled actions may spend
 * finishing or handing back; both wait at the same time. The rest leaves room to exit before a
 * process manager loses patience.
 */
const SHUTDOWN_WAIT_MS = 6000;

export function createWebinyApiHandler(config: CreateWebinyApiHandlerConfig) {
    let stopTaskRecovery: (() => void) | undefined;
    let stopScheduler: ((timeoutMs: number) => Promise<void>) | undefined;
    let stopWebsockets: (() => Promise<void>) | undefined;
    let closeMessageBus: (() => Promise<void>) | undefined;

    /*
     * Deployment-specific settings (public URLs, file storage, secrets) come from env, read once here
     * so a missing value stops the server at boot. Nothing deployment-specific is baked into the build.
     */
    const standaloneConfig = EnvStandaloneConfig.fromEnv(process.env);

    // One per process, to stdout. The root singletons below log through it, and so does every request.
    const logger = createLogger();

    /*
     * The transport-agnostic request stack, with the server's adapters. Every request's container
     * gets its tenant-neutral part (`child`), and each tenant scope of the request the rest. In one
     * container, it is also in the root as `ApiRequestRegistration`, for work outside a request that
     * needs a container a request would have: the SQL schema setup builds one on its own connection.
     */
    const stackConfig: RegisterApiRequestStackConfig = {
        extensions: config.extensions,
        // Why hooks (and not just registering the transports ourselves): `.register()` calls
        // are otherwise order-independent — you can register Features in any order, because
        // they only REGISTER, they don't RESOLVE during registration (resolution happens
        // later, in Initializers / SchemaFactories). The one thing that makes order matter is
        // a DEFAULT registration: e.g. `WebsocketsFeature` registers `NullWebsocketsTransport`
        // so the abstraction is always resolvable. Overriding it (last-registration-wins) means
        // our transport MUST be registered AFTER that Feature. These hooks are the seams
        // `registerApiRequestStack` provides for exactly that — each runs right after its Null
        // default, so the override is guaranteed without the caller knowing the internal order.
        transports: {
            /*
             * Public URLs and crypto secrets: no deploy step to discover them from, so they
             * come from env (StandaloneConfig, registered on the root).
             */
            hostingConfig: scopeContainer => {
                ConfigPublicUrlsFeature.register(scopeContainer);
                StandaloneCryptoConfigFeature.register(scopeContainer);
            },
            // Server WebSockets transport; resolves the shared connection manager + adapter
            // from the root (registered as singletons in `root`). Scheduler is NOT a per-request
            // transport here — it's a root singleton wired in `root` + `onServer` (see below).
            realtime: scopeContainer => {
                WebsocketsStandaloneFeature.register(scopeContainer);
            },
            /*
             * File-manager storage transport. Where AWS uploads straight to S3 (+ a separate
             * asset-delivery Lambda), the server takes uploads and serves files in-process.
             * FileManagerStandaloneFeature registers asset delivery (overriding the domain's
             * null impls) and the upload/multipart HTTP routes; they store through
             * `ObjectStorage`, which a project extension registers (`<Infra.FileStorage.Disk />`
             * a folder on disk, `<Infra.FileStorage.S3 />` an S3-compatible bucket).
             * `assertFileStorage` has made sure the build has one.
             */
            fileManager: scopeContainer => {
                const { uploadSecret } = standaloneConfig.fileStorage;
                FileManagerStandaloneFeature.register(scopeContainer, { uploadSecret });
            }
        }
    };

    return createServerHandler({
        keepAliveTimeoutMs: standaloneConfig.keepAliveTimeoutMs,
        root: async rootContainer => {
            /*
             * Secrets come from env only. A build that bakes one (the shared <Infra.Crypto.*> from
             * @webiny/project) is refused here, before the server accepts a request.
             */
            // Build params come from the deploy, the same for every request and tenant: they live in
            // the root, and every request container and tenant scope reads them from here.
            const buildParams = await registerRootBuildParams(rootContainer, config.extensions());
            assertNoBakedSecrets(buildParams);
            assertFileStorage(buildParams);

            // `<ApiExtension root>`: registered once, here, before the storage, so what the
            // storage's connections use (their connection types and error handlers) is there when
            // it registers.
            await registerRootExtensions(rootContainer, config.extensions());

            rootContainer.registerInstance(StandaloneConfig, standaloneConfig);
            rootContainer.registerInstance(Logger, logger);

            // Names this process in shared storage: task claims and websocket connections.
            rootContainer.register(RandomProcessOwner).inSingletonScope();

            // ── Transport (Node HTTP) ──────────────────────────────────
            // NodeHttpFeature registers the event type + HttpFeature (router) + the routing terminal.
            // registerHttpTransport also registers the tenant, identity and preview-as loading, and the
            // hand-off of each request into its tenant's scope once CORS and the tenant step are done.
            registerHttpTransport(rootContainer, NodeHttpFeature, NodeHttpInputHandler);

            // Every other event's handler chain runs in its tenant's scope: a background task or
            // scheduled action in the tenant of its payload, anything else as the root tenant.
            TenantScopesRootFeature.register(rootContainer);

            rootContainer.registerInstance(ApiRequestRegistration, {
                register: (container, options) => {
                    return registerApiRequestStackInOneContainer(container, stackConfig, options);
                }
            });

            // ── Storage (variant-supplied) ─────────────────────────────
            await config.registerRootStorage(rootContainer);

            // ── WebSockets transport (root) ────────────────────────────
            // The live sockets, the connection manager and the adapter live in the root as
            // singletons, shared between the upgrade acceptor (attachWebsocketsServer, below) and the
            // per-request ServerWebsocketsTransport that sends to those live sockets. The connections'
            // rows (ConnectionRegistry) are a storage, so they live in request containers: the
            // manager changes them by dispatching an event, which runs in a fresh one.
            WebsocketsServerRootFeature.register(rootContainer);

            /*
             * How a send reaches a socket another API process holds. Without a Redis URL there is
             * one process, and every socket is in it.
             */
            if (standaloneConfig.redisUrl) {
                WebsocketsRedisFeature.register(rootContainer, {
                    url: standaloneConfig.redisUrl,
                    logger
                });
            } else {
                rootContainer.register(InProcessMessageBus).inSingletonScope();
            }

            // ── GraphQL schema cache (root) ────────────────────────────
            // Root, so a built schema outlives the request that built it.
            GraphQLSchemaCacheFeature.register(rootContainer);

            // ── Encryption key cache (root) ────────────────────────────
            // Root, so the scrypt-derived key is computed once per process instead of per request.
            EncryptionKeyCacheFeature.register(rootContainer);
            // Root, so identity providers' signing keys are fetched once per process, not per request.
            JwksStoreFeature.register(rootContainer);

            // ── Background tasks (root) ────────────────────────────────
            // Mirrors the AWS handler registering its background-task transport at root. Where AWS
            // has Step Functions invoke the Lambda once per iteration, a root task loop dispatches a
            // BackgroundTaskEvent per iteration through the InputDispatcher (registered by
            // createServerHandler), and each one runs in a fresh request container.
            BackgroundTasksStandaloneFeature.register(rootContainer);

            // ── Scheduler (root) ───────────────────────────────────────
            // The scheduler is a single long-lived instance for ALL tenants, started once at boot
            // (onServer, below) — the counterpart of the WebSockets connection manager, NOT a per-request
            // transport. Registered here as SchedulerService (per-request create/update/delete during
            // mutations manipulate this one live timer set) plus the run/recover event handlers. When a
            // timer fires (outside any request) it dispatches a ScheduledActionEvent, handled in a fresh
            // request container by the same handler AWS uses.
            registerSchedulerServer(rootContainer);

            // ── Bulk actions (root) ───────────────────────────────────
            // Registers the EmptyTrashBinsEvent handler that the periodic trigger
            // (startBulkActionsServer, onServer below) dispatches.
            EmptyTrashBinsFeature.register(rootContainer);

            // ── File Manager (root) ───────────────────────────────────
            // Registers the DeleteTemporaryUploadsEvent handler that the periodic trigger
            // (startFileManagerServer, onServer below) dispatches.
            DeleteTemporaryUploadsFeature.register(rootContainer);

            // ── CORS allowed headers (root) ────────────────────────────
            // The request headers extensions allow in the CORS preflight: read once, at start, for
            // the CORS step, which runs at request level, before any tenant scope (where extensions
            // register). Last: it registers what a request has, the extensions included, in a
            // throwaway container.
            await registerRootAllowedRequestHeaders(rootContainer);

            // ── Declared storages (root) ───────────────────────────────
            // Refuses to start when an extra storage that wasn't retired was removed from the
            // config: tenants may still run on it. Needs a request's services, so it runs last.
            await guardDeclaredTenantStorages({
                root: rootContainer,
                registerRequest: container => registerApiRequestStack(container, stackConfig)
            });
        },

        child: async container => {
            await registerApiRequestStack(container, stackConfig);
        },

        onServer: async (server, rootContainer) => {
            // Attach the WebSockets upgrade handler to the running HTTP server, backed by the shared
            // (root) connection manager so request-time sends reach the live sockets.
            //
            // Authenticate each WebSocket connection from its `?token` JWT so it's registered under
            // the real identity (targeted server→client sends match by identity id). It's a callback
            // the handler supplies rather than something the WS server resolves itself — see
            // createWebsocketsAuthenticator for why (AuthenticationContext is per-request, unreachable
            // from the root container the WS server is attached to).
            const connectionManager = rootContainer.resolve(WebsocketsConnectionManager);
            const adapter = rootContainer.resolve(WebsocketsServerAdapter);
            const websockets = attachWebsocketsServer({
                server,
                connectionManager,
                adapter,
                authenticate: createWebsocketsAuthenticator(rootContainer, config.extensions)
            });
            await websockets.start();
            stopWebsockets = () => websockets.stop();

            // Receive sends and disconnects other API processes publish for this one's sockets.
            const messageBus = rootContainer.resolve(WebsocketsMessageBus);
            const processOwner = rootContainer.resolve(ProcessOwner);
            const handleBusMessage = createBusMessageHandler({
                connectionManager,
                adapter,
                logger
            });
            await messageBus.subscribe(processOwner.id, handleBusMessage);
            closeMessageBus = () => messageBus.close();
            logger.info(
                { messageBus: standaloneConfig.redisUrl ? "redis" : "in-process" },
                "[websockets] using message bus"
            );

            /*
             * Start the in-process scheduler timers, then re-arm persisted schedules in the
             * background, at boot and then every minute (see startSchedulerServer).
             */
            stopScheduler = await startSchedulerServer(rootContainer);

            // Start the periodic empty-trash-bin trigger.
            startBulkActionsServer(rootContainer);

            // Start the periodic trigger that deletes old temporary uploads.
            startFileManagerServer(rootContainer);

            /*
             * Take over tasks a restart or another process left behind, at boot and then every
             * minute (see startTaskRecovery).
             */
            stopTaskRecovery = startTaskRecovery(rootContainer);
        },

        onShutdown: async (rootContainer, { requestsFinished }) => {
            /*
             * Stop starting new work first: task recovery, and the scheduler's timers and recovery.
             * Then wait for what is running: tasks hand themselves back, so another process picks
             * them up at its next sweep, and scheduled actions already running get to finish.
             * Websockets close at the same time, with 1012 so clients reconnect to a process that
             * is up, and their connections leave the registry; that takes about a second. The
             * message bus closes last, once tasks, scheduled actions and HTTP requests in flight
             * are done: what they still send to browsers on other processes goes through it.
             */
            stopTaskRecovery?.();
            const tasks = stopBackgroundTasks(rootContainer, SHUTDOWN_WAIT_MS);
            const scheduledActions = stopScheduler?.(SHUTDOWN_WAIT_MS);
            const websockets = stopWebsockets?.();
            const workDone = Promise.allSettled([tasks, scheduledActions, requestsFinished]);
            const messageBus = workDone.then(() => closeMessageBus?.());

            // One failing part must not cut the others short; the first failure is reported after.
            const results = await Promise.allSettled([
                tasks,
                scheduledActions,
                websockets,
                messageBus
            ]);
            const failed = results.find((result): result is PromiseRejectedResult => {
                return result.status === "rejected";
            });
            if (failed) {
                throw failed.reason;
            }
        }
    });
}
