import { RequestTenantLoader as Abstraction } from "./abstractions.js";
import { RawTenantId } from "./abstractions.js";
import type { IRawTenantId } from "./abstractions.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/index.js";
import { RootTenantId } from "~/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";
import { TenantNotFoundError } from "./TenantNotFoundError.js";

/**
 * LOAD step: reads the raw tenant id (set by the transport's EXTRACT step into RawTenantId) and
 * resolves the Tenant. Transport-agnostic. Every request starts in root's scope: root's is built
 * from its id on the default storage and reads root's own record, and any other tenant's record is
 * read there, since every tenant's record is root's data. The tenant's record names its storage,
 * and the request then continues in that tenant's scope (`TenantScopes`), whose `TenantContext`
 * holds the tenant. A request to root stays in root's scope.
 */
export class RequestTenantLoaderImpl implements Abstraction.Interface {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private rawTenantId: IRawTenantId
    ) {}

    async establish(): Promise<Tenant> {
        const resolvedId = RootTenantId.orRoot(this.rawTenantId.get());

        // Before the system is installed, root's scope runs with the bootstrap root.
        return this.tenantScopes.withRootTenant(async scope => {
            if (RootTenantId.isRoot(resolvedId)) {
                return scope.tenant;
            }
            const result = await scope.resolve(GetTenantByIdUseCase).execute(resolvedId);
            if (result.isOk()) {
                return result.value;
            }
            /* Any other unknown tenant fails the request here. Carrying on with no tenant only
               moved the failure to whatever read the tenant next, and the admin login relies on
               this code to fall back to root when the tenant it remembered was deleted. */
            throw new TenantNotFoundError(resolvedId);
        });
    }
}

export const RequestTenantLoader = Abstraction.createImplementation({
    implementation: RequestTenantLoaderImpl,
    dependencies: [TenantScopes, RawTenantId]
});
