import { AsyncLocalStorage } from "node:async_hooks";
import { performance } from "node:perf_hooks";
import type { Container } from "@webiny/di";
import { createImplementation } from "@webiny/feature/api";
import { KernelExecution, RequestContainer } from "@webiny/api-kernel-core";
import {
    TenantScope,
    TenantScopeRegistration,
    TenantScopeUsage,
    TenantScopes as Abstraction_
} from "./abstractions.js";
import { TenantScopeImpl } from "./TenantScopeImpl.js";
import { TenantScopeIdentity } from "./TenantScopeIdentity.js";
import { MissingTenantScopeRegistrationError } from "./errors.js";
import { TenantScopeInBuildError } from "./errors.js";
import { TenantStorageNotConfiguredError } from "./errors.js";
import {
    getTenantScopeCacheSize,
    TENANT_SCOPE_CACHE_SIZE_BUILD_PARAM
} from "./tenantScopeCacheSize.js";
import { TenantContext } from "~/features/tenancy/TenantContext/abstractions.js";
import { assertTenantEnabled } from "~/features/tenancy/TenantContext/errors.js";
import {
    TenantStorageBackend,
    TenantStorages
} from "~/features/tenancy/TenantStorages/abstractions.js";
import { TenantStoragesImpl } from "~/features/tenancy/TenantStorages/TenantStorages.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/TenantStorageId.js";
import { RootTenantId } from "~/features/tenancy/TenantStorages/RootTenantId.js";
import { DefaultTenancyStorageOperationsProvider } from "~/features/storageOperations/TenancyStorageOperationsProvider.js";
import { TenantCache } from "~/features/tenancy/shared/abstractions.js";
import { createBootstrapRootTenant } from "~/features/tenancy/shared/bootstrapRootTenant.js";
import { Logger } from "~/features/logger/index.js";
import { BuildParams } from "~/features/buildParams/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";

/** A cached scope, and how many `withTenant` callbacks run in it now. */
interface ScopeEntry {
    readonly key: string;
    readonly scope: Promise<TenantScopeImpl>;
    inUse: number;
}

class TenantScopesImpl implements Abstraction_.Interface {
    /** Every scope kept: in use, being built, or idle. */
    private readonly scopes = new Map<string, ScopeEntry>();
    /** The idle ones among them, least recently used first. */
    private readonly idle = new Map<string, ScopeEntry>();
    private inUseCount = 0;
    /** How many idle scopes stay cached; `Infinity` keeps them all until the request ends. */
    private readonly cacheSize: number;
    /** The scope the calling code runs in, so a nested `withTenant()` knows its caller. */
    private readonly current = new AsyncLocalStorage<TenantScopeImpl>();
    /** The key of the scope whose registration the calling code runs in. */
    private readonly building = new AsyncLocalStorage<string>();
    private readonly storages: TenantStorages.Interface;

    constructor(
        private readonly requestContainer: Container,
        storages: TenantStorages.Interface | undefined,
        private readonly registration: TenantScopeRegistration.Interface | undefined,
        private readonly kernelExecution: KernelExecution.Interface | undefined,
        private readonly usage: TenantScopeUsage.Interface | undefined,
        private readonly logger: Logger.Interface | undefined,
        buildParams: BuildParams.Interface
    ) {
        this.cacheSize = getTenantScopeCacheSize(
            buildParams.get<string | number>(TENANT_SCOPE_CACHE_SIZE_BUILD_PARAM)
        );
        // A bare request (a test's) has no `TenantStorages`: only the default storage.
        this.storages = storages ?? new TenantStoragesImpl([]);
    }

    async withTenant<R>(
        tenant: Tenant,
        cb: (scope: TenantScope.Interface) => Promise<R>,
        opts: Abstraction_.Options = {}
    ): Promise<R> {
        // Before anything is built: a tenant with no storage, or an undeclared one, never gets a
        // connection.
        const storage = this.storages.forTenant(tenant, opts.storage);
        const backend = this.getBackend(storage, tenant.id);
        if (!opts.allowDisabled) {
            assertTenantEnabled(tenant);
        }

        const key = `${tenant.id}::${storage.toString()}`;
        return this.run(key, () => this.createScope(key, tenant.id, storage, backend, tenant), cb);
    }

    /*
     * Root's scope is built from what is known without any read: the id `root` and the default
     * storage. It reads root's own record inside itself. Every tenant's record is root's data, so
     * this is the one scope that can be entered before anything has been read.
     */
    async withRootTenant<R>(cb: (scope: TenantScope.Interface) => Promise<R>): Promise<R> {
        const tenantId = RootTenantId.VALUE;
        const storage = TenantStorageId.from(this.storages.getDefault().id);
        const backend = this.getBackend(storage, tenantId);

        const key = `${tenantId}::${storage.toString()}`;
        return this.run(
            key,
            () => this.createScope(key, tenantId, storage, backend),
            scope => {
                assertTenantEnabled(scope.tenant);
                return cb(scope);
            }
        );
    }

    async withEachTenant<R>(
        tenants: Tenant[],
        cb: (scope: TenantScope.Interface) => Promise<R>
    ): Promise<R[]> {
        const results: R[] = [];
        for (const tenant of tenants) {
            results.push(await this.withTenant(tenant, cb));
        }
        return results;
    }

    private getBackend(storage: TenantStorageId, tenantId: string): TenantStorageBackend.Interface {
        const backend = this.storages.getBackend(storage.toString());
        if (!backend) {
            throw new TenantStorageNotConfiguredError(storage.toString(), tenantId);
        }
        return backend;
    }

    private async run<R>(
        key: string,
        build: () => Promise<TenantScopeImpl>,
        cb: (scope: TenantScope.Interface) => Promise<R>
    ): Promise<R> {
        // Waiting for the scope it is building would never end.
        if (this.building.getStore() === key) {
            throw new TenantScopeInBuildError(key);
        }
        const caller = this.current.getStore();
        // In use from here, before it is built: a scope being built is never released.
        const entry = this.acquire(key, build);
        try {
            const scope = await entry.scope;
            return await this.enter(scope, caller, cb);
        } finally {
            this.release(entry);
        }
    }

    private enter<R>(
        scope: TenantScopeImpl,
        caller: TenantScopeImpl | undefined,
        cb: (scope: TenantScope.Interface) => Promise<R>
    ): Promise<R> {
        const run = () => this.current.run(scope, () => cb(scope));

        /*
         * The request entering its own tenant's scope, or a scope entering itself: there is no other
         * identity to carry, the scope loads or already has its own.
         */
        if (!caller || caller === scope) {
            return scope.runInFrame(run);
        }

        /*
         * Read in the caller's frame: its identity context belongs to the caller's scope. The same
         * user then runs in the target scope, checked against that tenant's permissions.
         */
        const callerIdentity = caller.getIdentityContext();
        if (!callerIdentity) {
            return scope.runInFrame(run);
        }
        const identity = callerIdentity.getIdentity();
        const authorizationEnabled = callerIdentity.isAuthorizationEnabled();

        return scope.runInFrame(() => {
            const identityContext = scope.getIdentityContext();
            if (!identityContext) {
                return run();
            }
            return identityContext.withIdentity(identity, () => {
                return authorizationEnabled
                    ? identityContext.withAuthorization(run)
                    : identityContext.withoutAuthorization(run);
            });
        });
    }

    private acquire(key: string, build: () => Promise<TenantScopeImpl>): ScopeEntry {
        let entry = this.scopes.get(key);
        if (!entry) {
            const created = build();
            const newEntry: ScopeEntry = { key, scope: created, inUse: 0 };
            // A scope that failed to build is built again on the next call.
            created.catch(() => {
                if (this.scopes.get(key) === newEntry) {
                    this.scopes.delete(key);
                }
            });
            this.scopes.set(key, newEntry);
            entry = newEntry;
        }

        if (entry.inUse === 0) {
            this.idle.delete(key);
            this.inUseCount++;
        }
        entry.inUse++;
        this.usage?.counts(this.scopes.size, this.inUseCount);
        return entry;
    }

    private release(entry: ScopeEntry): void {
        entry.inUse--;
        if (entry.inUse > 0) {
            return;
        }
        this.inUseCount--;
        // A scope that failed to build is no longer kept.
        if (this.scopes.get(entry.key) !== entry) {
            return;
        }
        this.idle.set(entry.key, entry);
        this.evictIdle();
    }

    /**
     * Drops the least recently used idle scopes past the cache size. Nothing else references a
     * dropped scope (a parent container keeps no reference to its children), so its container and
     * everything built in it can be garbage collected.
     */
    private evictIdle(): void {
        while (this.idle.size > this.cacheSize) {
            const [key] = this.idle.keys();
            this.idle.delete(key);
            this.scopes.delete(key);
            this.usage?.scopeReleased();
        }
    }

    /**
     * Builds a tenant's scope: its storage's backend registers first, so every feature finds its
     * storage there, then the API's features. Root's scope, built without a record, reads root's own
     * record inside itself once its storage is registered.
     */
    private async createScope(
        key: string,
        tenantId: string,
        storage: TenantStorageId,
        backend: TenantStorageBackend.Interface,
        tenant?: Tenant
    ): Promise<TenantScopeImpl> {
        if (!this.registration) {
            throw new MissingTenantScopeRegistrationError();
        }
        const startedAt = performance.now();

        const container = this.requestContainer.createChildContainer();
        // Everything that resolves "the current container" (the HTTP router, GraphQL resolvers,
        // task and websocket runners) resolves from the scope.
        container.registerInstance(RequestContainer, container);

        const execution = this.kernelExecution?.createNested(`tenant:${tenantId}`);
        if (execution) {
            container.registerInstance(KernelExecution, execution);
        }

        const scope = new TenantScopeImpl(tenantId, storage.toString(), container, execution);
        container.registerInstance(TenantScope, scope);
        container.register(TenantScopeIdentity);

        const register = async () => {
            await backend.registerScope(container);
            // Known before the features register: they may read the scope's tenant while they do.
            const scopeTenant = tenant ?? (await this.loadRootTenant(container));
            scope.setTenant(scopeTenant);
            await this.registration!.register(container);
            // Whoever enters the scope is checked: a disabled tenant's can be built for its data.
            container.resolve(TenantContext).setTenant(scopeTenant, { allowDisabled: true });
        };
        await this.building.run(key, () => scope.runInFrame(register));

        const durationMs = performance.now() - startedAt;
        this.usage?.scopeBuilt(durationMs);
        this.logger?.debug(
            {
                tenant: tenantId,
                storage: storage.toString(),
                durationMs: Math.round(durationMs * 100) / 100
            },
            "[tenancy] Built a tenant scope."
        );

        return scope;
    }

    /*
     * Root's record, read with the tenant registry storage of root's storage, which its backend has
     * just registered: not through `TenantCache`, whose loader enters root's scope, which is being
     * built right now. The request's cache gets it too. Before the system is installed there is
     * none, and root runs as the in-memory bootstrap root, so the install can run and create the
     * real one.
     */
    private async loadRootTenant(container: Container): Promise<Tenant> {
        const provider = container.resolveImplementation(DefaultTenancyStorageOperationsProvider);
        const storage = provider.create();
        const [record] = await storage.getTenantsByIds([RootTenantId.VALUE]);
        const root = RootTenantId.isRoot(record?.id) ? record : undefined;
        if (root) {
            container.resolveAll(TenantCache)[0]?.prime(RootTenantId.VALUE, root);
        }
        return root ?? createBootstrapRootTenant();
    }
}

export const TenantScopes = createImplementation({
    abstraction: Abstraction_,
    implementation: TenantScopesImpl,
    dependencies: [
        RequestContainer,
        [TenantStorages, { optional: true }],
        [TenantScopeRegistration, { optional: true }],
        [KernelExecution, { optional: true }],
        [TenantScopeUsage, { optional: true }],
        [Logger, { optional: true }],
        BuildParams
    ]
});
