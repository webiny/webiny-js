import type { Abstraction, Container } from "@webiny/di";
import { RequestContainer } from "@webiny/api-kernel-core";
import { type TenantScope, TenantScopes as Abstraction_ } from "./abstractions.js";
import { NoTenantScopesError, TenantStorageNotConfiguredError } from "./errors.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import { TenantContext } from "~/features/tenancy/TenantContext/abstractions.js";
import { assertTenantEnabled } from "~/features/tenancy/TenantContext/errors.js";
import { GetRootTenantUseCase } from "~/features/tenancy/GetRootTenant/index.js";
import type { Tenant } from "~/types/tenancy.js";

class ContainerScope implements TenantScope.Interface {
    constructor(
        private readonly container: Container,
        public readonly storage: string
    ) {}

    /** The container's tenant, as its services see it. */
    get tenant(): Tenant {
        return this.resolve(TenantContext).getTenant();
    }

    resolve<T>(abstraction: Abstraction<T>): T {
        return this.container.resolve(abstraction);
    }

    resolveAll<T>(abstraction: Abstraction<T>): T[] {
        return this.container.resolveAll(abstraction);
    }
}

/**
 * `TenantScopes` of a container that holds the whole API for one tenant: `ApiCoreFeature`
 * registered without `tenantScope`, as the test harnesses that don't build tenant scopes do. Its
 * only scope is the container itself, for the container's own tenant. Any other tenant throws
 * `NoTenantScopesError`: its services would act on the container's tenant. It runs on the default
 * storage only, the one the container was built on.
 *
 * `RequestContainer` is the container that holds the whole API: `ApiCoreFeature` registers it there.
 * The container's tenant is read through its scope, not injected: `TenantContext` depends on
 * `TenantScopes` (for its deprecated `with*` methods).
 */
class TenantScopesSingleContainerImpl implements Abstraction_.Interface {
    private readonly scope: ContainerScope;

    constructor(
        container: Container,
        private readonly getRootTenant: GetRootTenantUseCase.Interface,
        private readonly storages: TenantStorages.Interface
    ) {
        this.scope = new ContainerScope(container, storages.getDefault().id);
    }

    async withTenant<R>(
        tenant: Tenant,
        cb: (scope: TenantScope.Interface) => Promise<R>,
        opts: Abstraction_.Options = {}
    ): Promise<R> {
        // The container runs on the default storage only: it was built on it.
        const storage = this.storages.forTenant(tenant, opts.storage).toString();
        if (!this.storages.isDefault(storage)) {
            throw new TenantStorageNotConfiguredError(storage, tenant.id);
        }
        if (!opts.allowDisabled) {
            assertTenantEnabled(tenant);
        }

        const current = this.scope.tenant;
        if (!current || current.id !== tenant.id) {
            throw new NoTenantScopesError(current?.id, tenant.id);
        }
        return cb(this.scope);
    }

    async withRootTenant<R>(cb: (scope: TenantScope.Interface) => Promise<R>): Promise<R> {
        const result = await this.getRootTenant.execute();
        if (result.isFail()) {
            throw result.error;
        }
        return this.withTenant(result.value, cb);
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
}

export const SingleContainerTenantScopes = Abstraction_.createImplementation({
    implementation: TenantScopesSingleContainerImpl,
    dependencies: [RequestContainer, GetRootTenantUseCase, TenantStorages]
});
