import { CreateTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ICreateTenantInput } from "./abstractions.js";
import { CreateTenantRepository } from "./abstractions.js";
import { Result } from "@webiny/feature/api";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { Tenant } from "~/shared/Tenant.js";
import { TenantId } from "~/api/domain/TenantId.js";
import { TenantPersistenceError } from "~/api/domain/errors.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";

class CreateTenantUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantScopes: TenantScopes.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(input: ICreateTenantInput): Promise<Result<Tenant, UseCaseAbstraction.Error>> {
        // Authorization checks
        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const tenant = Tenant.from({
            id: TenantId.from(input.id),
            values: {
                name: input.name,
                description: input.description || "(no description)",
                extensions: input.extensions ?? {},
                status: "disabled",
                isInstalled: false,
                // The new tenant is a child of the tenant creating it.
                parent: this.tenantContext.getTenant().id
            }
        });

        /*
         * Every tenant's entry lives in root's CMS. The caller was authorized above, in its own
         * scope; it holds no permissions in root, so the entry is written there without them.
         * Switching to root's scope can itself throw: that is a persistence failure too.
         */
        try {
            const result = await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(scope => {
                    return scope.resolve(CreateTenantRepository).execute(tenant);
                });
            });
            if (result.isFail()) {
                return Result.fail(result.error);
            }

            return Result.ok(result.value);
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: CreateTenantUseCase,
    dependencies: [TenantAccess, TenantContext, TenantScopes, IdentityContext]
});
