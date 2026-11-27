import { Result } from "@webiny/feature/api";
import { TenantContext, TenantPath } from "@webiny/api-core/exports/api/tenancy.js";
import { ListTenantsRepository, ListTenantsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 1000;

class ListTenantsUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private tenantContext: TenantContext.Interface,
        private repository: ListTenantsRepository.Interface
    ) {}

    async execute(input: UseCaseAbstraction.Input = {}) {
        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const tenant = this.tenantContext.getTenant();

        return this.repository.list({
            parent: { id: tenant.id, path: TenantPath.fromStored(tenant) },
            descendants: input.descendants === true,
            limit: Math.min(Math.max(input.limit || DEFAULT_LIMIT, 1), MAX_LIMIT),
            after: input.after || undefined
        });
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: ListTenantsUseCase,
    dependencies: [TenantAccess, TenantContext, ListTenantsRepository]
});
