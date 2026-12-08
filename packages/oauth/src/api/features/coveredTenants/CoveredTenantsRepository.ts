import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { RootTenantId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { CoveredTenantsRepository as RepositoryAbstraction } from "./abstractions.js";

// Not one model's failure: a tenant record couldn't be read.
const TENANT_RECORDS = "tenants";

// The tenant, or `null` when it no longer exists.
async function loadTenant(root: TenantScope.Interface, id: string): Promise<Tenant | null> {
    if (RootTenantId.isRoot(id)) {
        return root.tenant;
    }
    const result = await root.resolve(GetTenantByIdUseCase).execute(id);
    if (result.isOk()) {
        return result.value;
    }
    if (result.error.type === "UNKNOWN") {
        throw result.error.cause;
    }
    return null;
}

function isUsable(tenant: Tenant | null): tenant is Tenant {
    return !!tenant && tenant.status !== "disabled";
}

class CoveredTenantsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private tenantScopes: TenantScopes.Interface) {}

    async list(grant: Grant) {
        const tenants = await this.listForGrants([grant]);
        if (tenants.isFail()) {
            return Result.fail(tenants.error);
        }
        const ids = grant.tenants.toArray();
        return Result.ok(ids.flatMap(id => tenants.value.get(id) ?? []));
    }

    async listForGrants(grants: Grant[]) {
        const ids = [...new Set(grants.flatMap(grant => grant.tenants.toArray()))];
        try {
            const tenants = await this.tenantScopes.withRootTenant(root => {
                return Promise.all(ids.map(id => loadTenant(root, id)));
            });
            return Result.ok(new Map(tenants.filter(isUsable).map(tenant => [tenant.id, tenant])));
        } catch (error) {
            const reason = error instanceof Error ? error : { message: String(error) };
            return Result.fail(new OAuthPersistenceError(TENANT_RECORDS, reason));
        }
    }
}

export const CoveredTenantsRepository = RepositoryAbstraction.createImplementation({
    implementation: CoveredTenantsRepositoryImpl,
    dependencies: [TenantScopes]
});
