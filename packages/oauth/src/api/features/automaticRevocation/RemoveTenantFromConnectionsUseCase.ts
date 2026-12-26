import { Result } from "@webiny/feature/api";
import type { GrantTenantRemovalReason } from "~/api/domain/types.js";
import { ListGrantsUseCase } from "~/api/features/grants/listGrants/index.js";
import { GrantTenantRemover } from "~/api/features/revocation/abstractions.js";
import { RemoveTenantFromConnectionsUseCase as UseCaseAbstraction } from "./abstractions.js";

class RemoveTenantFromConnectionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private listGrants: ListGrantsUseCase.Interface,
        private remover: GrantTenantRemover.Interface
    ) {}

    async execute(filter: UseCaseAbstraction.Filter, reason: GrantTenantRemovalReason) {
        const grants = await this.listGrants.execute({
            tenant: filter.tenantId,
            identityId: filter.identityId
        });
        if (grants.isFail()) {
            return Result.fail(grants.error);
        }

        // One after another: each removal may publish an event its handlers write records for.
        const now = Date.now();
        for (const grant of grants.value) {
            if (!grant.isUsable(now)) {
                continue;
            }
            const removed = await this.remover.remove(grant, filter.tenantId, reason);
            if (removed.isFail()) {
                return Result.fail(removed.error);
            }
        }
        return Result.ok();
    }
}

export const RemoveTenantFromConnectionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: RemoveTenantFromConnectionsUseCaseImpl,
    dependencies: [ListGrantsUseCase, GrantTenantRemover]
});
