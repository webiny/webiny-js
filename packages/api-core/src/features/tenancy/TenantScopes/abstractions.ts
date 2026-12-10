import { createAbstraction } from "@webiny/feature/api";
import type { Abstraction, Container } from "@webiny/di";
import type { InputChainRunner } from "@webiny/api-kernel-core";
import type { Tenant } from "~/types/tenancy.js";
import type { IdentityContext } from "~/features/security/IdentityContext/abstractions.js";

export { DEFAULT_TENANT_STORAGE } from "~/features/tenancy/TenantStorages/abstractions.js";

/**
 * One tenant's scope in a request: a container nested in the request container, built for that
 * tenant. Its `TenantContext` holds the tenant, and every service resolved from it (repositories,
 * storage operations, caches) acts on that tenant.
 *
 * Inside a `TenantScopes` callback, resolve services from the scope. Plain values (an identity, ids)
 * may come from outside, services may not: a service of another scope throws
 * `StaleKernelExecutionError` when used in this one.
 */
export interface ITenantScope {
    readonly tenant: Tenant;
    /**
     * The id of the storage the scope runs on: the tenant's `settings.storage`, or
     * `DEFAULT_TENANT_STORAGE` (root's, and every tenant's that names none).
     */
    readonly storage: string;
    resolve<T>(abstraction: Abstraction<T>): T;
    resolveAll<T>(abstraction: Abstraction<T>): T[];
}

/** A tenant's scope, given to a `TenantScopes` callback: resolve that tenant's services from it. */
export const TenantScope = createAbstraction<ITenantScope>("Tenancy/TenantScope");

export namespace TenantScope {
    export type Interface = ITenantScope;
}

export interface ITenantScopesOptions {
    /**
     * The storage the scope runs on, instead of the tenant's own (`settings.storage`, or the default
     * storage). A storage the deploy doesn't declare throws `TenantStorageNotConfiguredError`.
     */
    storage?: string;
}

/**
 * Runs code in a tenant's scope. Scopes are built on first use, one per tenant and storage, and
 * reused while they are cached, so entering one again is cheap.
 *
 * A scope runs on its tenant's storage: the one its `settings.storage` names, or the deploy's default
 * storage when it names none. Root always runs on the default storage. Root is the system's catalog:
 * every tenant's record and the global key-value store are root's data, so a scope on another
 * storage reaches them through root's scope.
 *
 * A scope is never dropped while a callback still runs in it (the request's own scope runs the
 * whole request). Once idle, it stays cached among the most recently used idle scopes, up to
 * the `TenantScopeCacheSize` build param (10 by default); older ones are dropped and their memory freed.
 * Entering a dropped tenant builds a fresh scope: services kept from the old one throw
 * `StaleKernelExecutionError` when used.
 *
 * The callback runs with the caller's identity and authorization state: the same user, checked
 * against the target tenant's permissions, and with authorization off if the caller turned it off.
 *
 * Request-level and tenant-neutral: resolve it from any container of the request.
 */
export interface ITenantScopes {
    withTenant<R>(
        tenant: Tenant,
        cb: (scope: ITenantScope) => Promise<R>,
        opts?: ITenantScopesOptions
    ): Promise<R>;
    /**
     * Runs `cb` in root's scope. Root's scope is built from the id `root` on the default storage,
     * with no read before it; it loads root's own record inside itself (before the system is
     * installed, an in-memory bootstrap root).
     */
    withRootTenant<R>(cb: (scope: ITenantScope) => Promise<R>): Promise<R>;
    /** Runs `cb` in each tenant's scope, one after another. */
    withEachTenant<R>(tenants: Tenant[], cb: (scope: ITenantScope) => Promise<R>): Promise<R[]>;
}

/**
 * Run work in another tenant's scope (or the root tenant's, or each of several tenants'), resolving
 * that tenant's services from the scope. The one sanctioned place to resolve services by hand.
 */
export const TenantScopes = createAbstraction<ITenantScopes>("Tenancy/TenantScopes");

export namespace TenantScopes {
    export type Interface = ITenantScopes;
    export type Options = ITenantScopesOptions;
}

/** What a request's `TenantScopes` held, for the per-request summary. */
export interface ITenantScopeUsageSummary {
    /** Scopes built during the request, the request's own included. */
    built: number;
    /** Idle scopes dropped from the cache to stay within its limit. */
    released: number;
    /** Most scopes kept at once: in use, being built, or idle in the cache. */
    peakHeld: number;
    /** Most scopes in use at once: with a `withTenant` callback still running in them. */
    peakInUse: number;
    /** Total time spent building scopes, in milliseconds. */
    buildMs: number;
}

/**
 * Counts what a request's `TenantScopes` built, held and released, and logs it as one line when the
 * request's handler chain ends: at debug level, or as a warning when more scopes were in use at
 * once than `TENANT_SCOPES_IN_USE_WARNING`, which no cache limit can free.
 *
 * Request-level, next to `TenantScopes`.
 */
export interface ITenantScopeUsage {
    scopeBuilt(durationMs: number): void;
    scopeReleased(): void;
    /** The scopes kept and the scopes in use right now: updates the peaks. */
    counts(held: number, inUse: number): void;
    getSummary(): ITenantScopeUsageSummary;
    /** Logs the summary. */
    report(): void;
}

export const TenantScopeUsage = createAbstraction<ITenantScopeUsage>("Tenancy/TenantScopeUsage");

export namespace TenantScopeUsage {
    export type Interface = ITenantScopeUsage;
    export type Summary = ITenantScopeUsageSummary;
}

/**
 * The identity context of a tenant scope, if the scope's stack has one (a test's minimal stack may
 * not). `TenantScopes` registers it in each scope it builds, to carry the caller's identity into
 * another tenant's scope.
 */
export interface ITenantScopeIdentity {
    readonly identityContext: IdentityContext.Interface | undefined;
}

export const TenantScopeIdentity = createAbstraction<ITenantScopeIdentity>(
    "Tenancy/TenantScopeIdentity"
);

export namespace TenantScopeIdentity {
    export type Interface = ITenantScopeIdentity;
}

/**
 * One tenant's DI container and the execution frame its services run in. Services of the container
 * can only be used inside that frame. It lives for one request: it is a child of the request
 * container, and nothing keeps it between requests.
 */
export interface IFramedTenantContainer {
    readonly container: Container;
    /** Runs `cb`, and everything it starts, in the scope's execution frame. */
    runInFrame<T>(cb: () => T): T;
}

/**
 * Creates the framed container of a new tenant scope. `TenantScopes` builds the scope in it: the storage,
 * the API's features, the tenant. It keeps the kernel out of `TenantScopes`: the one implementation,
 * `KernelFramedTenantContainerFactory`, nests the container in the request container and gives it a
 * nested `KernelExecution`.
 *
 * Request-level, next to `TenantScopes`: `TenantNeutralRequestFeature` registers both.
 */
export interface IFramedTenantContainerFactory {
    create(tenantId: string): IFramedTenantContainer;
}

export const FramedTenantContainerFactory = createAbstraction<IFramedTenantContainerFactory>(
    "Tenancy/FramedTenantContainerFactory"
);

export namespace FramedTenantContainerFactory {
    export type Interface = IFramedTenantContainerFactory;
    export type FramedTenantContainer = IFramedTenantContainer;
}

/**
 * Registers what a tenant scope has (the API's features, the storages, the project's extensions)
 * into a new scope's container. The transport registers it in the request container, next to the
 * tenant-neutral part of the request it registers there (`registerApiRequestStack`).
 */
export interface ITenantScopeRegistration {
    register(container: Container): Promise<void>;
}

export const TenantScopeRegistration = createAbstraction<ITenantScopeRegistration>(
    "Tenancy/TenantScopeRegistration"
);

export namespace TenantScopeRegistration {
    export type Interface = ITenantScopeRegistration;
}

/**
 * Which tenant an event runs in:
 * - `{ tenantId }`: that tenant, or the root tenant for `null`. With `ifUnknown: "root"` an unknown
 *   tenant runs in the root tenant's scope too, instead of failing with `TenantNotFoundError`.
 * - `"tenant-neutral"`: in no tenant's scope, with only the request container's services: the SQL
 *   schema setup, which runs before any tenant exists, and an HTTP request, whose router enters the
 *   tenant's scope itself once CORS and the tenant step are done.
 */
export type EventTenant =
    | { tenantId: string | null; ifUnknown?: "fail" | "root" }
    | "tenant-neutral";

/**
 * Names the tenant of the events it knows: the EXTRACT step of the tenant, one per transport or
 * event type (`tenant` of a background task's payload, the connection's tenant of a WebSocket event).
 * Registered in the root. Returns `undefined` for an event it doesn't know.
 *
 * An event no source knows runs in the root tenant's scope.
 */
export interface IInputTenantSource {
    getTenant(request: InputChainRunner.Request): EventTenant | undefined;
}

export const InputTenantSource = createAbstraction<IInputTenantSource>("Tenancy/InputTenantSource");

export namespace InputTenantSource {
    export type Interface = IInputTenantSource;
    export type Tenant = EventTenant;
}
