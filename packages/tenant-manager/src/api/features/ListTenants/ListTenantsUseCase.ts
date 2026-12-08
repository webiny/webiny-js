import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantPath } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { ListTenantsRepository } from "./abstractions.js";
import { ListTenantsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { TenantPersistenceError } from "~/api/domain/errors.js";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 1000;

class ListTenantsUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantScopes: TenantScopes.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(input: UseCaseAbstraction.Input = {}) {
        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const tenant = this.tenantContext.getTenant();
        const params: ListTenantsRepository.Params = {
            parent: { id: tenant.id, path: TenantPath.fromStored(tenant) },
            descendants: input.descendants === true,
            limit: Math.min(Math.max(input.limit || DEFAULT_LIMIT, 1), MAX_LIMIT),
            after: input.after || undefined
        };

        /*
         * Every tenant's entry lives in root's CMS. The caller was authorized above, in its own
         * scope; it holds no permissions in root, so the entries are read there without them.
         * Switching to root's scope can itself throw: that is a persistence failure too.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(scope => {
                    return scope.resolve(ListTenantsRepository).list(params);
                });
            });
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: ListTenantsUseCase,
    dependencies: [TenantAccess, TenantContext, TenantScopes, IdentityContext]
});
