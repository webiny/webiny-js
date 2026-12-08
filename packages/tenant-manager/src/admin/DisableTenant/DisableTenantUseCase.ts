import { DisableTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DisableTenantRepository } from "./abstractions.js";

class DisableTenantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DisableTenantRepository.Interface) {}

    async execute(tenantId: string): UseCaseAbstraction.Return {
        return this.repository.execute(tenantId);
    }
}

export const DisableTenantUseCase = UseCaseAbstraction.createImplementation({
    implementation: DisableTenantUseCaseImpl,
    dependencies: [DisableTenantRepository]
});
