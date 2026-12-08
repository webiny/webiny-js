import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { ListTenantsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListTenantsRepository } from "./abstractions.js";
import type { ListTenantsParams } from "~/types/tenancy.js";
import type { ListTenantsStorageParams } from "~/types/tenancy.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/abstractions.js";
import { TenantPath } from "~/features/tenancy/shared/TenantPath.js";

class ListTenantsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private repository: ListTenantsRepository.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface
    ) {}

    async execute(params: ListTenantsParams = {}) {
        if (!params.parent) {
            return Result.ok(await this.repository.list());
        }

        /* Storage finds the tenants below the parent by its path, so load the parent first. */
        const parent = await this.getTenantById.execute(params.parent);
        const parentPath = TenantPath.forParent(params.parent, parent.isOk() ? parent.value : null);
        if (!parentPath) {
            return Result.ok([]);
        }

        const storageParams: ListTenantsStorageParams = {
            parent: { id: params.parent, path: parentPath },
            descendants: params.descendants === true
        };

        return Result.ok(await this.repository.list(storageParams));
    }
}

export const ListTenantsUseCase = createImplementation({
    abstraction: UseCaseAbstraction,
    implementation: ListTenantsUseCaseImpl,
    dependencies: [ListTenantsRepository, GetTenantByIdUseCase]
});
