import type { Container } from "@webiny/di";
import { registerExtensions } from "@webiny/handler";
import { RequestContainer } from "@webiny/api-kernel-core";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { ApiCoreFeature } from "@webiny/api-core";
import { TenantNeutralRequestFeature } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantScopeRegistration } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { DEFAULT_TENANT_STORAGE } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { createDefaultTenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import type { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { ContainerAiSdkToolHandlerResolver } from "~/ai/ContainerAiSdkToolHandlerResolver.js";
import { HeadlessCmsFeature } from "@webiny/api-headless-cms";
import { AcoHcmsFeature } from "@webiny/api-headless-cms-aco";
import { HcmsTasksFeature } from "@webiny/api-headless-cms-tasks";
import { CmsWorkflowsFeature } from "@webiny/api-headless-cms-workflows";
import { CmsSchedulerFeature } from "@webiny/api-headless-cms-scheduler";
import { MailerFeature } from "@webiny/api-mailer";
import { RecordLockingAppFeature } from "@webiny/api-record-locking";
import { AuditLogsFeature } from "@webiny/api-audit-logs";
import { DashboardAppFeature } from "@webiny/api-dashboard";
import { AcoFeature } from "@webiny/api-aco";
import { BackgroundTasksFeature } from "@webiny/background-tasks/api";
import { FileManagerAppFeature } from "@webiny/api-file-manager";
import { FileManagerAcoFeature } from "@webiny/api-file-manager-aco";
import { WebsiteBuilderFeature } from "@webiny/api-website-builder";
import { WebsiteBuilderWorkflowsFeature } from "@webiny/api-website-builder-workflows";
import { WebsiteBuilderSchedulerFeature } from "@webiny/api-website-builder-scheduler";
import { WebsocketsFeature } from "@webiny/api-websockets";
import { WorkflowsFeature } from "@webiny/api-workflows";
import { SchedulerFeature } from "@webiny/api-scheduler";

/** Installs a hosting-specific transport adapter into the per-request container at its interleave point. */
export type TransportRegistrar = (container: Container) => void | Promise<void>;

export interface RegisterApiRequestStackConfig {
    /**
     * Project-defined extensions, applied at register() time (so extension features — including
     * code-defined CMS models — are registered before anything lists/caches the model set).
     */
    extensions: () => Parameters<typeof registerExtensions>[1];
    /**
     * Hosting-specific transport adapters, each installed at its exact interleave point in the stack.
     * Every entry follows the same shape: it runs immediately AFTER the transport-agnostic domain
     * Feature has registered its NULL default, and overrides that default (nearest-container-last-wins)
     * with the real adapter. Each is optional — omit one for a deployment/transport that lacks that
     * capability. AWS supplies AWS adapters (API Gateway Management API / EventBridge / S3); the
     * standalone server supplies in-process adapters (server WebSockets / in-process scheduler / local disk).
     */
    transports?: {
        /**
         * Hosting-specific replacements for api-core defaults, run right after `ApiCoreFeature`:
         * `PublicUrls` (default: every URL unknown), `CdnCache` (default: nothing to invalidate), and
         * `EncryptionConfig` / `HashingConfig` (default: read from build params).
         */
        hostingConfig?: TransportRegistrar;
        /**
         * Real-time (WebSockets) transport, run right after `WebsocketsFeature`. Overrides the
         * NullWebsocketsTransport, otherwise every server→client send() is a silent no-op.
         */
        realtime?: TransportRegistrar;
        /**
         * Scheduler transport, run AFTER `SchedulerFeature` and BEFORE `CmsSchedulerFeature`.
         */
        scheduler?: TransportRegistrar;
        /**
         * File-manager storage transport, run AFTER `FileManagerAppFeature` (which registers the
         * AssetDeliveryRoute + NULL asset-delivery impls). Overrides those nulls with real impls and
         * adds the file-operation features.
         */
        fileManager?: TransportRegistrar;
    };
}

/**
 * Registers the transport-AGNOSTIC Webiny API request stack. This is shared by all transport
 * composition packages (`@webiny/api-composition-aws`, `-standalone`) so the feature set and its
 * ordering live in ONE place and can't drift between transports.
 *
 * The request container gets only the tenant-neutral part: the raw request values, the request's
 * tenant cache and `TenantScopes`. It holds no storage: the request's tenant is read in root's scope. Build params come from the
 * deploy, the same for every request and tenant, so the transport registers them once in the root
 * (`registerRootBuildParams`), before any request registers a feature that reads them (features
 * gate themselves on `FeatureFlags`, a build param, at register() time). Everything else is
 * tenant-specific and registers in each tenant scope the request enters, through the
 * `TenantScopeRegistration` registered here ({@link registerApiTenantScope}). The request's own work
 * runs in its tenant's scope (`TenantScopesRootFeature`, which the transport registers in the root).
 *
 * Transport- and storage-specific pieces are injected via the hooks in {@link RegisterApiRequestStackConfig}
 * at their exact interleave points. The caller is responsible for the ROOT-container transport wiring
 * (HTTP/event transport, tenant sources, identity loaders, DB + storage) before dispatch reaches
 * this per-request stack. That includes the `Logger`: api-core registers none, so a root without one
 * fails the first time anything that logs is built.
 */
export async function registerApiRequestStack(
    container: Container,
    config: RegisterApiRequestStackConfig
): Promise<void> {
    // Refresh the WCP license BEFORE any feature registers — this is the single per-request refresh.
    // register()-time feature-flag checks (e.g. the private-files gate) and WcpContext.canUse* both
    // read it via the process cache (`WcpLicenseProvider.get()` / `WcpLicenseLoader.getCached()`). Runs here
    // — the shared request stack both hosting types call — so no handler wires it. Process-cached
    // (~5-min TTL) + single-flighted → cheap no-op on warm requests.
    await WcpLicenseLoader.load();

    const extensions = config.extensions();

    // ── Tenant-neutral request: raw values, tenant cache, TenantScopes ──
    TenantNeutralRequestFeature.register(container);

    // ── Everything tenant-specific: per tenant scope ───────────
    container.registerInstance(TenantScopeRegistration, {
        register: scope => registerApiTenantScope(scope, config, extensions)
    });
}

export interface RegisterApiRequestStackInOneContainerOptions {
    /** The storage's backend to register. Default: the default storage's. */
    backend?: TenantStorageBackend.Interface;
}

/**
 * Registers the request stack in ONE container: the tenant-neutral part and a tenant scope's part on
 * the default storage, or on the storage of `options.backend`. For work outside a request that needs
 * everything a request has, without a tenant: the SQL schema setup, which sets up the tables of
 * exactly the storages and modules the API runs, once per storage.
 *
 * The container is its own `RequestContainer`, as a request's is: services built while it
 * registers (`TenantContext`, through `TenantScopes`) depend on it.
 */
export async function registerApiRequestStackInOneContainer(
    container: Container,
    config: RegisterApiRequestStackConfig,
    options: RegisterApiRequestStackInOneContainerOptions = {}
): Promise<void> {
    container.registerInstance(RequestContainer, container);
    await registerApiRequestStack(container, config);

    // A tenant scope gets its storage from `TenantScopes`; this container is none, so it registers
    // the storage's itself, before any feature.
    const backend = options.backend ?? getDefaultBackend(container);
    await backend.registerScope(container);

    await registerApiTenantScope(container, config);
}

const getDefaultBackend = (container: Container): TenantStorageBackend.Interface => {
    const [storages] = container.resolveAll(TenantStorages);
    const declared = storages?.getBackend(DEFAULT_TENANT_STORAGE);
    return declared ?? createDefaultTenantStorageBackend();
};

/**
 * Registers a tenant scope's part of the request stack: every domain feature + the GraphQL engine,
 * in the correct (order-sensitive) sequence, on top of the tenant-neutral part its parent (the
 * request container) has. The scope's storage is already there: `TenantScopes` registers the
 * scope's storage backend first.
 *
 * ORDER IS LOAD-BEARING — do not reorder. Notably: extensions must be applied before anything that
 * lists + caches the scope's model set; the GraphQL engine must be registered last.
 */
export async function registerApiTenantScope(
    container: Container,
    config: RegisterApiRequestStackConfig,
    extensions: ReturnType<RegisterApiRequestStackConfig["extensions"]> = config.extensions()
): Promise<void> {
    // ── Core API: tenant/identity contexts, security, users, ... (the tenant registry and the raw
    // request values come from the request container) ─────────
    ApiCoreFeature.register(container, { wcpLicense: undefined, tenantScope: true });
    // The adapter behind api-core's AiSdkToolHandlerResolver port: it needs the scope's container.
    container.register(ContainerAiSdkToolHandlerResolver);
    await config.transports?.hostingConfig?.(container);

    // ── CMS ────────────────────────────────────────────────────
    HeadlessCmsFeature.register(container, { type: "manage" });
    AcoFeature.register(container);
    AcoHcmsFeature.register(container);
    HcmsTasksFeature.register(container);

    // ── File Manager (domain) + storage transport ──────────────
    FileManagerAppFeature.register(container);
    FileManagerAcoFeature.register(container);
    await config.transports?.fileManager?.(container);

    // ── Website Builder ────────────────────────────────────────
    WebsiteBuilderFeature.register(container);
    WebsiteBuilderWorkflowsFeature.register(container);
    WebsiteBuilderSchedulerFeature.register(container);

    // ── Websockets (domain) + real-time transport ──────────────
    WebsocketsFeature.register(container);
    await config.transports?.realtime?.(container);

    // ── Supporting services ────────────────────────────────────
    MailerFeature.register(container);
    RecordLockingAppFeature.register(container, {});
    AuditLogsFeature.register(container, {});
    DashboardAppFeature.register(container);
    BackgroundTasksFeature.register(container);

    // ── Workflows ──────────────────────────────────────────────
    WorkflowsFeature.register(container);
    CmsWorkflowsFeature.register(container);

    // ── Scheduler + scheduler transport ────────────────────────
    SchedulerFeature.register(container);
    await config.transports?.scheduler?.(container);
    CmsSchedulerFeature.register(container);

    // ── Extensions ─────────────────────────────────────────────
    // Apply at register() time so extension features — including code-defined CMS models
    // (ModelFactory), e.g. Languages — are registered before anything populates ModelCache. Anything
    // reaching the model set through GetModel/ListModels (which go via ModelsFetcher ->
    // ModelCache.getOrSet) caches it for the rest of the request, so a set built before extensions
    // register would be missing their models. Every consumer now resolves models at schema-build or
    // resolver time, i.e. after all registration.
    await registerExtensions(container, extensions);

    // ── GraphQL engine (always last) ───────────────────────────
    GraphQLEngineFeature.register(container);
}
